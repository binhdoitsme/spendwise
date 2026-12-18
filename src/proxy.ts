import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { unauthorized } from "./app/api/api-responses";
import { appConfig } from "./config/appConfig";
import { JwtTokenHandler } from "./modules/auth/infrastructure/external/jwt-token-handler";

/**
 * Copy every Set-Cookie header from `source` onto `response`, verbatim.
 *
 * Must use headers.getSetCookie(): headers.get("set-cookie") joins multiple
 * cookies (and fragments inside Expires= dates) into one comma-separated
 * string, which can't be split back reliably. The old code did exactly that
 * and then wrote fragments to `cookieStore` (next/headers) — which never
 * reaches the browser, so refreshed tokens were silently lost.
 */
function copySetCookies(source: Headers, response: NextResponse) {
  const setCookies =
    typeof source.getSetCookie === "function" ? source.getSetCookie() : [];
  if (setCookies.length === 0) {
    const joined = source.get("set-cookie");
    if (joined) {
      setCookies.push(joined);
    }
  }
  for (const cookie of setCookies) {
    response.headers.append("set-cookie", cookie);
  }
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname.startsWith("/_next") || pathname.includes(".")) {
    return NextResponse.next({ request });
  }
  let cookieStore = await cookies();
  if (
    pathname.startsWith("/api/sessions") ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/api/registration")
  ) {
    return NextResponse.next({ request });
  }

  const tokenHandler = new JwtTokenHandler(
    process.env.JWT_SECRET_KEY!,
    process.env.JWT_EXPIRES_IN!
  );

  if (
    cookieStore.has("accessToken") &&
    !(await tokenHandler.getUserFromAccessToken(
      cookieStore.get("accessToken")!.value
    ))
  ) {
    cookieStore.delete("accessToken");
  }

  let response: NextResponse | undefined;

  if (cookieStore.has("refreshToken") && !cookieStore.has("accessToken")) {
    // try refresh access token
    console.log("Try refresh access token at:", request.nextUrl.pathname);
    const refreshUrl = new URL("/api/sessions", request.nextUrl.origin);
    const refreshResponse = await fetch(refreshUrl, {
      method: "PATCH",
      headers: {
        cookie: request.headers.get("cookie") ?? "",
      },
    });
    response = NextResponse.next({ request });
    const setCookies =
      typeof refreshResponse.headers.getSetCookie === "function"
        ? refreshResponse.headers.getSetCookie()
        : [];
    if (setCookies.length > 0) {
      // Forward the refreshed cookies (new access token, possibly rotated
      // refresh token) to the browser on THIS response. Writing them to
      // cookieStore instead would lose them — see copySetCookies note.
      copySetCookies(refreshResponse.headers, response);
      for (const raw of setCookies) {
        const [pair] = raw.split(";");
        const eq = pair.indexOf("=");
        if (eq > 0) {
          cookieStore.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
        }
      }
    } else {
      // clear token
      const cleanupUrl = new URL("/api/sessions", request.nextUrl.origin);
      await fetch(cleanupUrl, {
        method: "DELETE",
        headers: {
          cookie: request.headers.get("cookie") ?? "",
        },
      });
      response = undefined;
    }
    cookieStore = await cookies();
  }

  if (!cookieStore.has("accessToken")) {
    if (pathname.startsWith("/api")) {
      return unauthorized();
    } else {
      return NextResponse.redirect(
        new URL("/auth/sign-in", request.nextUrl.origin)
      );
    }
  } else {
    const userMeta = await tokenHandler.getUserFromAccessToken(
      cookieStore.get("accessToken")!.value
    );
    if (userMeta) {
      request.headers.set(appConfig.userIdHeader, JSON.stringify(userMeta));
    }
  }
  return response ?? NextResponse.next({ request });
}
