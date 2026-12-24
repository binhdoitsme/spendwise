/**
 * @jest-environment node
 */

import { provideReportServices } from "@/modules/reports/reports.module";
import { NextRequest } from "next/server";
import { POST } from "./route";

jest.mock("../../../../modules/reports/reports.module", () => ({
  provideReportServices: jest.fn(),
}));

function req(body?: unknown, userId?: string) {
  const headers: Record<string, string> = {};
  if (userId !== undefined) {
    headers["X-User-ID"] = JSON.stringify({ userId });
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  return new NextRequest("http://localhost/api/reports/cashback", {
    method: "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const getCashbackMonthSummary = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(provideReportServices).mockReturnValue({
    getCashbackMonthSummary,
  } as unknown as ReturnType<typeof provideReportServices>);
});

describe("POST /api/reports/cashback", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await POST(req({ accountId: "card-1" }));

    expect(res.status).toBe(401);
    expect(getCashbackMonthSummary).not.toHaveBeenCalled();
  });

  it("returns the summary envelope and forwards the caller", async () => {
    const summary = {
      month: "2026-12",
      categories: [],
      currencies: [],
    };
    getCashbackMonthSummary.mockResolvedValue(summary);

    const res = await POST(
      req({ accountId: "card-1", month: "2026-12" }, "user-1")
    );

    expect(res.status).toBe(200);
    expect(getCashbackMonthSummary).toHaveBeenCalledWith({
      accountId: "card-1",
      month: "2026-12",
      userId: "user-1",
    });
    expect(await res.json()).toEqual({
      statusCode: 200,
      data: { summary },
    });
  });

  it("returns 404 when the account is missing or foreign", async () => {
    getCashbackMonthSummary.mockRejectedValue({
      code: 404,
      message: "Account not found",
    });

    const res = await POST(req({ accountId: "card-1" }, "user-2"));

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({
      statusCode: 404,
      message: "Account not found",
    });
  });

  it("returns 400 for REPORT-001", async () => {
    getCashbackMonthSummary.mockRejectedValue({
      code: "REPORT-001",
      message: "Cashback tracking is only available for credit accounts",
    });

    const res = await POST(req({ accountId: "card-1" }, "user-1"));

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });

  it("returns 400 for REPORT-002", async () => {
    getCashbackMonthSummary.mockRejectedValue({
      code: "REPORT-002",
      message: "Month must be in yyyy-MM format",
    });

    const res = await POST(
      req({ accountId: "card-1", month: "2026-13" }, "user-1")
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });
});
