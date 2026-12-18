import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { Account } from "./account";

const userId = new UserId("user-1");

function creditCard(expiration: DateTime) {
  return Account.credit(
    "Visa",
    "Bank",
    "1234",
    15,
    30,
    expiration,
    userId,
    undefined,
    new AccountId("acc-1")
  );
}

describe("Account.getStatus", () => {
  it("returns active for an active cash account", () => {
    expect(Account.cash("Wallet", userId).getStatus()).toBe("active");
  });

  it("returns inactive for a deactivated account", () => {
    const account = Account.cash("Wallet", userId);
    account.deactivate();
    expect(account.getStatus()).toBe("inactive");
  });

  it("keeps a credit card active through the end of its expiration month", () => {
    const card = creditCard(DateTime.utc(2026, 5, 1));
    expect(card.getStatus(DateTime.utc(2026, 5, 31, 23, 59))).toBe("active");
  });

  it("returns expired for a credit card after its expiration month", () => {
    const card = creditCard(DateTime.utc(2026, 5, 1));
    expect(card.getStatus(DateTime.utc(2026, 6, 1))).toBe("expired");
  });

  it("reports a deactivated expired card as inactive", () => {
    const card = creditCard(DateTime.utc(2020, 1, 1));
    card.deactivate();
    expect(card.getStatus(DateTime.utc(2026, 12, 18))).toBe("inactive");
  });

  it("never expires non-credit accounts", () => {
    const debit = Account.debit("Debit", "Bank", "5678", userId);
    expect(debit.getStatus(DateTime.utc(2099, 1, 1))).toBe("active");
  });
});
