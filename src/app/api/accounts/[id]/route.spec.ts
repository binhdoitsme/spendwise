/**
 * @jest-environment node
 */

import { AccountDetailedDto } from "@/modules/accounts/application/dto/dtos.types";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { NextRequest } from "next/server";
import { invalidateJournalCache } from "../../journals/invalidate-journal-cache";
import { DELETE, GET, PATCH } from "./route";

jest.mock("../../../../modules/accounts/account.module", () => ({
  provideAccountServices: jest.fn(),
}));

jest.mock("../../journals/invalidate-journal-cache", () => ({
  invalidateJournalCache: jest.fn(),
}));

const account = {
  id: "account-1",
  type: "debit",
  isActive: true,
  displayName: "Checking",
  owner: {
    userId: "user-1",
    firstName: "Owner",
    lastName: "User",
    email: "owner@example.com",
  },
  bankName: "Bank",
  last4: "1234",
} as AccountDetailedDto;

function req(userId?: string) {
  return new NextRequest("http://localhost/api/accounts/account-1", {
    headers:
      userId === undefined
        ? {}
        : { "X-User-ID": JSON.stringify({ userId }) },
  });
}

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
  return new NextRequest("http://localhost/api/accounts/account-1", {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

const getAccount = jest.fn();
const editAccount = jest.fn();
const deleteAccount = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(provideAccountServices).mockReturnValue({
    getAccount,
    editAccount,
    deleteAccount,
  } as unknown as ReturnType<typeof provideAccountServices>);
});

describe("GET /api/accounts/[id]", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await GET(req(), ctx("account-1"));
    expect(res.status).toBe(401);
    expect(getAccount).not.toHaveBeenCalled();
  });

  it("returns 200 with the account when the caller owns it", async () => {
    getAccount.mockResolvedValue(account);
    const res = await GET(req("user-1"), ctx("account-1"));
    expect(res.status).toBe(200);
    expect(getAccount).toHaveBeenCalledWith("account-1", "user-1");
    expect(await res.json()).toMatchObject({
      statusCode: 200,
      data: { account: { id: "account-1" } },
    });
  });

  it("returns 404 for an account owned by somebody else", async () => {
    getAccount.mockResolvedValue(undefined);
    const res = await GET(req("user-2"), ctx("account-1"));
    expect(res.status).toBe(404);
    expect(getAccount).toHaveBeenCalledWith("account-1", "user-2");
    expect(await res.json()).toMatchObject({
      statusCode: 404,
      message: "Account not found: account-1",
    });
  });

  it("returns 404 for a missing account", async () => {
    getAccount.mockResolvedValue(undefined);
    const res = await GET(req("user-1"), ctx("missing"));
    expect(res.status).toBe(404);
  });

  it("returns 500 when the lookup fails", async () => {
    getAccount.mockRejectedValue(new Error("database down"));
    const res = await GET(req("user-1"), ctx("account-1"));
    expect(res.status).toBe(500);
  });
});

describe("PATCH /api/accounts/[id]", () => {
  it("returns 401 when the caller is not authenticated", async () => {
    const res = await PATCH(
      mutationReq("PATCH", { name: "x" }),
      ctx("account-1")
    );
    expect(res.status).toBe(401);
    expect(editAccount).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 204 and invalidates the account cache on success", async () => {
    editAccount.mockResolvedValue(undefined);
    const res = await PATCH(
      mutationReq("PATCH", { name: "Wallet" }, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(204);
    expect(editAccount).toHaveBeenCalledWith(
      "account-1",
      { name: "Wallet" },
      "user-1"
    );
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
  });

  it("404s when patching an account owned by someone else", async () => {
    editAccount.mockRejectedValue({ code: 404, message: "Account not found" });
    const res = await PATCH(
      mutationReq("PATCH", { name: "x" }, "user-2"),
      ctx("other-account")
    );
    expect(res.status).toBe(404);
    expect(editAccount).toHaveBeenCalledWith(
      "other-account",
      { name: "x" },
      "user-2"
    );
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/accounts/[id]", () => {
  it("401s when deleting without a caller", async () => {
    const res = await DELETE(mutationReq("DELETE"), ctx("account-1"));
    expect(res.status).toBe(401);
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 204 and invalidates the account cache on success", async () => {
    deleteAccount.mockResolvedValue(undefined);
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(204);
    expect(deleteAccount).toHaveBeenCalledWith("account-1", "user-1");
    expect(invalidateJournalCache).toHaveBeenCalledWith(undefined, [
      "account:account-1",
    ]);
  });

  it("returns 404 and does not invalidate when the account is foreign", async () => {
    deleteAccount.mockRejectedValue({ code: 404, message: "Account not found" });
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-2"),
      ctx("other-account")
    );
    expect(res.status).toBe(404);
    expect(deleteAccount).toHaveBeenCalledWith("other-account", "user-2");
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });

  it("returns 409 when the account is still in use", async () => {
    deleteAccount.mockRejectedValue({
      code: "ACC-003",
      message:
        "This account is still used by 2 journal(s) or has transactions. Unlink it first.",
    });
    const res = await DELETE(
      mutationReq("DELETE", undefined, "user-1"),
      ctx("account-1")
    );
    expect(res.status).toBe(409);
    expect(deleteAccount).toHaveBeenCalledWith("account-1", "user-1");
    expect(await res.json()).toMatchObject({
      statusCode: 409,
      message:
        "This account is still used by 2 journal(s) or has transactions. Unlink it first.",
      error: "Conflict",
    });
    expect(invalidateJournalCache).not.toHaveBeenCalled();
  });
});
