import { ApplicationError } from "@/modules/shared/base/errors";
import { NextResponse } from "next/server";

const HTTP_STATUS_TEXT: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
};

export function handleError(err: unknown, message?: string) {
  const code = (err as { code?: unknown; message?: unknown } | null)?.code;
  if (typeof code === "number" && code >= 400 && code < 600) {
    return NextResponse.json(
      {
        statusCode: code,
        message: message ?? (err as { message?: string }).message,
        error: HTTP_STATUS_TEXT[code] ?? "Error",
        data: err,
      },
      { status: code }
    );
  }
  if ((err as ApplicationError).code) {
    return NextResponse.json(
      {
        statusCode: 400,
        message,
        error: "Bad Request",
        data: err,
      },
      { status: 400 }
    );
  }
  console.error(err);
  return NextResponse.json(
    {
      statusCode: 500,
      error: "Internal Server Error",
      message: message ?? (err as Error).message,
      data: {},
    },
    { status: 500 }
  );
}
