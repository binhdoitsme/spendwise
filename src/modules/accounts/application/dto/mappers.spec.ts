import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { Account } from "../../domain/account";
import { mapAccountToBasicDto } from "./mappers";

const user = {
  id: new UserId("user-1"),
  email: Email.from("user@example.com"),
  firstName: "A",
  lastName: "B",
};

describe("mapAccountToBasicDto", () => {
  it("exposes the computed status", () => {
    const expired = Account.credit(
      "Visa",
      "Bank",
      "1234",
      15,
      30,
      DateTime.utc(2020, 1, 1),
      new UserId("user-1"),
      undefined,
      new AccountId("acc-1")
    );
    expect(mapAccountToBasicDto(expired, user).status).toBe("expired");
  });

  it("exposes active for a usable account", () => {
    const cash = Account.cash("Wallet", new UserId("user-1"));
    expect(mapAccountToBasicDto(cash, user).status).toBe("active");
  });
});
