/**
 * @jest-environment node
 */

import { provideCashbackServices } from "@/modules/accounts/account.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../../../journals/invalidate-journal-cache";
import { DELETE, PATCH } from "./route";

jest.mock("../../../../../../modules/accounts/account.module", () => ({
  provideCashbackServices: jest.fn(),
}));

jest.mock("../../../../journals/invalidate-journal-cache", () => ({
  invalidateJournalCache: jest.fn(),
}));

function mutationReq(
  method: "PATCH" | "DELETE",
  body?: unknown,
  userId?: string
) {
  const headers: Record<string, string> = {};
  if (userId !== undefined) {
    headers["X-User-ID"] = JSON.stringify({ userId });
  }
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  return new NextRequest(
    "http://localhost/api/accounts/account-1/cashback-categories/category-1",
    {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }
  );
}

function ctx(id: string, categoryId: string) {
  return { params: Promise.resolve({ id, categoryId }) };
}

const edit = jest.fn();
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(provideCashbackServices).mockReturnValue({
    edit,
    remove,
  } as unknown as ReturnType<typeof provideCashbackServices>);
});

describe("PATCH /api/accounts/[id]/cashback-categories/[categoryId]", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await PATCH(
      mutationReq("PATCH", { name: "Dining" }),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(401);
    expect(edit).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 204 and invalidates the account cache on success", async () => {
    edit.mockResolvedValue(undefined);
    const body = { name: "Dining", rateBps: 300, isDefault: true };
    const res = await PATCH(
      mutationReq("PATCH", body, "user-1"),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(204);
    expect(edit).toHaveBeenCalledWith(
      "account-1",
      "category-1",
      body,
      "user-1"
    );
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
  });

  it("returns 404 and does not invalidate when the category is foreign", async () => {
    edit.mockRejectedValue({
      code: 404,
      message: "Cashback category not found",
    });
    const res = await PATCH(
      mutationReq("PATCH", { name: "Dining" }, "user-2"),
      ctx("account-1", "other-category")
    );
    expect(res.status).toBe(404);
    expect(edit).toHaveBeenCalledWith(
      "account-1",
      "other-category",
      { name: "Dining" },
      "user-2"
    );
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 400 and does not invalidate for an invalid rate", async () => {
    edit.mockRejectedValue({
      code: "ACC-006",
      message:
        "Cashback rate must be an integer between 0 and 10000 basis points",
    });
    const res = await PATCH(
      mutationReq("PATCH", { rateBps: 20000 }, "user-1"),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(400);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
    expect(await res.json()).toMatchObject({
      statusCode: 400,
      error: "Bad Request",
    });
  });
});

describe("DELETE /api/accounts/[id]/cashback-categories/[categoryId]", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await DELETE(
      mutationReq("DELETE"),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(401);
    expect(remove).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 204 and invalidates the account cache on success", async () => {
    remove.mockResolvedValue(undefined);
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-1"),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(204);
    expect(remove).toHaveBeenCalledWith(
      "account-1",
      "category-1",
      "user-1"
    );
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
  });

  it("returns 404 and does not invalidate when the category is foreign", async () => {
    remove.mockRejectedValue({
      code: 404,
      message: "Cashback category not found",
    });
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-2"),
      ctx("account-1", "other-category")
    );
    expect(res.status).toBe(404);
    expect(remove).toHaveBeenCalledWith(
      "account-1",
      "other-category",
      "user-2"
    );
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 400 and does not invalidate when the account is not a credit account", async () => {
    remove.mockRejectedValue({
      code: "ACC-004",
      message: "Cashback categories are only available for credit accounts",
    });
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-1"),
      ctx("account-1", "category-1")
    );
    expect(res.status).toBe(400);
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });
});
