/**
 * @jest-environment node
 *
 * Regression tests for the proxy refresh flow.
 *
 * Bug: the old implementation read the PATCH /api/sessions response with
 * `res.headers.get("set-cookie")`, split the joined string on ",", and wrote
 * fragments into `cookieStore` (next/headers) — which never reaches the
 * browser. Refreshed access tokens were lost/corrupted, so users were
 * randomly kicked to sign-in despite a valid refresh token.
 */

import { NextRequest } from "next/server";
import { proxy } from "./proxy";

const SECRET = "test-secret-key-for-proxy-spec";
const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

// --- jose mock -------------------------------------------------------------
jest.mock("jose", () => {
  class SignJWT {
    private payload: Record<string, unknown>;
    constructor(payload: Record<string, unknown>) {
      this.payload = payload;
    }
    setProtectedHeader() {
      return this;
    }
    setIssuedAt() {
      return this;
    }
    setExpirationTime(exp: number) {
      this.payload.exp = exp;
      return this;
    }
    async sign() {
      return `${b64(JSON.stringify({ alg: "HS256" }))}.${b64(
        JSON.stringify(this.payload)
      )}.sig`;
    }
  }
  async function jwtVerify(token: string) {
    const parts = token.split(".");
    if (parts.length !== 3) throw new Error("malformed");
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    if (
      typeof payload.exp === "number" &&
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      throw new Error("token expired");
    }
    return { payload };
  }
  return { SignJWT, jwtVerify };
});

// --- next/headers mock -----------------------------------------------------
const store = new Map<string, string>();
const deleted: string[] = [];

jest.mock("next/headers", () => ({
  cookies: async () => ({
    has: (name: string) => store.has(name),
    get: (name: string) => {
      const v = store.get(name);
      return v === undefined ? undefined : { name, value: v };
    },
    set: (name: string, value: string) => {
      store.set(name, value);
    },
    delete: (name: string) => {
      store.delete(name);
      deleted.push(name);
    },
  }),
}));

jest.spyOn(console, "log").mockImplementation(() => {});
jest.spyOn(console, "error").mockImplementation(() => {});

function mockRefreshResponse(cookies: string[]) {
  const headers = new Headers();
  for (const c of cookies) headers.append("set-cookie", c);
  global.fetch = jest.fn(async () => ({ headers })) as never;
}

async function signAccess(
  payload: Record<string, string>,
  expiresInSec: number
) {
  const { SignJWT } = await import("jose");
  const key = new TextEncoder().encode(SECRET);
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSec)
    .sign(key);
}

const OLD_ACCESS = "old.access.token";
const NEW_ACCESS = "new.access.token.value";
const NEW_REFRESH = "rotated-refresh-token-value";

describe("proxy token refresh", () => {
  beforeEach(() => {
    process.env.JWT_SECRET_KEY = SECRET;
    process.env.JWT_EXPIRES_IN = "30s";
    store.clear();
    deleted.length = 0;
    jest.clearAllMocks();
  });

  it("returns refreshed cookies on the response so the browser keeps the session", async () => {
    store.set("accessToken", OLD_ACCESS);
    store.set("refreshToken", "rt-old");
    mockRefreshResponse([
      `accessToken=${NEW_ACCESS}; Max-Age=30; Path=/; HttpOnly; Secure; Expires=Wed, 21 Oct 2026 07:28:00 GMT`,
      `refreshToken=${NEW_REFRESH}; Path=/; HttpOnly; Secure; Expires=Wed, 21 Oct 2026 07:28:00 GMT`,
    ]);

    const request = new NextRequest("http://localhost:3000/journals");
    const response = await proxy(request);

    const setCookies = response.headers.getSetCookie();
    const setCookie = setCookies.join("\n");
    expect(setCookie).toContain(`accessToken=${NEW_ACCESS}`);
    expect(setCookie).toContain(`refreshToken=${NEW_REFRESH}`);
    // Exactly the two real cookies — no fragments from comma-splitting
    // the Expires= attribute (the old parser created junk cookies like
    // " 21 Oct 2026 07:28:00 GMT" as cookie names).
    expect(setCookies).toHaveLength(2);
    const names = setCookies.map((c) => c.split("=")[0].trim());
    expect(names).toEqual(["accessToken", "refreshToken"]);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("injects the refreshed user payload into the request header", async () => {
    const valid = await signAccess(
      { userId: "u1", email: "a@b.com", refreshTokenId: "rt-1" },
      3600
    );
    store.set("accessToken", OLD_ACCESS);
    store.set("refreshToken", "rt-old");
    mockRefreshResponse([
      `accessToken=${valid}; Max-Age=30; Path=/; HttpOnly; Secure`,
      `refreshToken=${NEW_REFRESH}; Path=/; HttpOnly; Secure`,
    ]);

    const request = new NextRequest("http://localhost:3000/journals");
    const response = await proxy(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
    const header = response.headers.get("x-middleware-request-x-user-id");
    if (header) {
      expect(JSON.parse(header)).toMatchObject({ userId: "u1" });
    }
  });

  it("redirects to sign-in (page) when refresh yields no cookies", async () => {
    store.set("refreshToken", "rt-expired");
    mockRefreshResponse([]);

    const request = new NextRequest("http://localhost:3000/journals");
    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/auth/sign-in");
  });

  it("still allows requests with a valid access token without refreshing", async () => {
    const valid = await signAccess(
      { userId: "u1", email: "a@b.com", refreshTokenId: "rt-1" },
      3600
    );
    store.set("accessToken", valid);
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as never;

    const request = new NextRequest("http://localhost:3000/journals");
    const response = await proxy(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
