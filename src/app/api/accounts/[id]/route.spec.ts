/**
 * @jest-environment node
 */

import { AccountDetailedDto } from "@/modules/accounts/application/dto/dtos.types";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { NextRequest } from "next/server";
import { GET } from "./route";

jest.mock("../../../../modules/accounts/account.module", () => ({
  provideAccountServices: jest.fn(),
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

function ctx(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("GET /api/accounts/[id]", () => {
  const getAccount = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(provideAccountServices).mockReturnValue({
      getAccount,
    } as unknown as ReturnType<typeof provideAccountServices>);
  });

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
