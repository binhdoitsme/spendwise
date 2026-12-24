/**
 * @jest-environment node
 */

import { provideCashbackServices } from "@/modules/accounts/account.module";
import { CashbackCategoryDto } from "@/modules/accounts/application/dto/dtos.types";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../../journals/invalidate-journal-cache";
import { GET, POST, PUT } from "./route";

jest.mock("../../../../../modules/accounts/account.module", () => ({
  provideCashbackServices: jest.fn(),
}));

jest.mock("../../../journals/invalidate-journal-cache", () => ({
  invalidateJournalCache: jest.fn(),
}));

const categories = [
  {
    id: "category-1",
    accountId: "account-1",
    name: "Groceries",
    rateBps: 500,
    capPerMonth: 100000,
    isDefault: false,
  },
] as CashbackCategoryDto[];

function req(method: "GET" | "POST" | "PUT", body?: unknown, userId?: string) {
  const headers: Record<string, string> = {};
  if (userId !== undefined) {
    headers["X-User-ID"] = JSON.stringify({ userId });
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  return new NextRequest(
    "http://localhost/api/accounts/account-1/cashback-categories",
    {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }
  );
}

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

const list = jest.fn();
const create = jest.fn();
const saveAll = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(provideCashbackServices).mockReturnValue({
    list,
    create,
    saveAll,
  } as unknown as ReturnType<typeof provideCashbackServices>);
});

describe("GET /api/accounts/[id]/cashback-categories", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await GET(req("GET"), ctx("account-1"));
    expect(res.status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it("returns 200 with the categories envelope", async () => {
    list.mockResolvedValue(categories);
    const res = await GET(req("GET", undefined, "user-1"), ctx("account-1"));
    expect(res.status).toBe(200);
    expect(list).toHaveBeenCalledWith("account-1", "user-1");
    expect(await res.json()).toEqual({
      statusCode: 200,
      data: { categories },
    });
  });

  it("returns 404 when the account is missing or foreign", async () => {
    list.mockRejectedValue({ code: 404, message: "Account not found" });
    const res = await GET(req("GET", undefined, "user-2"), ctx("account-1"));
    expect(res.status).toBe(404);
    expect(list).toHaveBeenCalledWith("account-1", "user-2");
    expect(await res.json()).toMatchObject({
      statusCode: 404,
      message: "Account not found",
    });
  });

  it("returns 400 when the account is not a credit account", async () => {
    list.mockRejectedValue({
      code: "ACC-004",
      message: "Cashback categories are only available for credit accounts",
    });
    const res = await GET(req("GET", undefined, "user-1"), ctx("account-1"));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });
});

describe("PUT /api/accounts/[id]/cashback-categories", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await PUT(
      req("PUT", { categories: [] }),
      ctx("account-1")
    );
    expect(res.status).toBe(401);
    expect(saveAll).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 200 with the saved categories and invalidates the cache", async () => {
    saveAll.mockResolvedValue(categories);
    const body = {
      categories: [
        {
          id: "category-1",
          name: "Groceries",
          rateBps: 500,
          capPerMonth: null,
          isDefault: false,
        },
      ],
    };
    const res = await PUT(req("PUT", body, "user-1"), ctx("account-1"));
    expect(res.status).toBe(200);
    expect(saveAll).toHaveBeenCalledWith("account-1", body, "user-1");
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
    expect(await res.json()).toEqual({
      statusCode: 200,
      data: { categories },
    });
  });

  it("returns 404 and does not invalidate for a foreign category", async () => {
    saveAll.mockRejectedValue({
      code: 404,
      message: "Cashback category not found",
    });
    const res = await PUT(
      req("PUT", { categories: [] }, "user-2"),
      ctx("account-1")
    );
    expect(res.status).toBe(404);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 400 and does not invalidate for malformed input", async () => {
    saveAll.mockRejectedValue({
      code: "ACC-010",
      message: "Cashback category list is invalid",
    });
    const res = await PUT(
      req("PUT", { categories: null }, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(400);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });

  it("returns 400 and does not invalidate when multiple defaults are sent", async () => {
    saveAll.mockRejectedValue({
      code: "ACC-008",
      message: "Only one cashback category can be marked as the default",
    });
    const res = await PUT(
      req("PUT", { categories: [] }, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(400);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });
});

describe("POST /api/accounts/[id]/cashback-categories", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await POST(
      req("POST", { name: "Groceries", rateBps: 500 }),
      ctx("account-1")
    );
    expect(res.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 201 with the new category id and invalidates the account cache", async () => {
    create.mockResolvedValue({ categoryId: "category-1" });
    const body = { name: "Groceries", rateBps: 500, capPerMonth: 100000 };
    const res = await POST(
      req("POST", body, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(201);
    expect(create).toHaveBeenCalledWith("account-1", body, "user-1");
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
    expect(await res.json()).toEqual({
      statusCode: 201,
      data: { categoryId: "category-1" },
    });
  });

  it("returns 404 and does not invalidate when the account is foreign", async () => {
    create.mockRejectedValue({ code: 404, message: "Account not found" });
    const res = await POST(
      req("POST", { name: "Groceries", rateBps: 500 }, "user-2"),
      ctx("account-1")
    );
    expect(res.status).toBe(404);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 400 and does not invalidate for an invalid rate", async () => {
    create.mockRejectedValue({
      code: "ACC-006",
      message:
        "Cashback rate must be an integer between 0 and 10000 basis points",
    });
    const res = await POST(
      req("POST", { name: "Groceries", rateBps: 20000 }, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(400);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });
});
