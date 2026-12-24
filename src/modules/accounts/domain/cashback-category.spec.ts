import {
  AccountId,
  CashbackCategoryId,
} from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { CashbackCategory } from "./cashback-category";

const accountId = new AccountId("acc-1");
const fixedDate = DateTime.fromISO("2026-01-01T00:00:00Z", { zone: "utc" });

function restored(
  overrides: Partial<{
    name: string;
    rateBps: number;
    capPerMonth: number | undefined;
    isDefault: boolean;
    position: number;
  }> = {}
): CashbackCategory {
  return CashbackCategory.restore({
    id: new CashbackCategoryId("cat-1"),
    accountId,
    name: "Groceries",
    rateBps: 100,
    capPerMonth: undefined,
    isDefault: false,
    position: 0,
    createdAt: fixedDate,
    updatedAt: fixedDate,
    ...overrides,
  });
}

function expectErrorCode(fn: () => unknown, code: string): void {
  let caught: unknown;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  expect(caught).toMatchObject({ code });
}

describe("CashbackCategory", () => {
  it("creates a non-default category with no cap and generated id", () => {
    const category = CashbackCategory.create({
      accountId,
      name: "Groceries",
      rateBps: 500,
    });

    expect(category.id).toBeInstanceOf(CashbackCategoryId);
    expect(category.id.value).toEqual(expect.any(String));
    expect(category.accountId.equals(accountId)).toBe(true);
    expect(category.name).toBe("Groceries");
    expect(category.rateBps).toBe(500);
    expect(category.capPerMonth).toBeUndefined();
    expect(category.isDefault).toBe(false);
  });

  it("trims the name and keeps a 0 rate and 0 cap valid", () => {
    const category = CashbackCategory.create({
      accountId,
      name: "  Dining  ",
      rateBps: 0,
      capPerMonth: 0,
    });

    expect(category.name).toBe("Dining");
    expect(category.rateBps).toBe(0);
    expect(category.capPerMonth).toBe(0);
  });

  it.each(["", "   "])("rejects blank name %p with ACC-005", (name) => {
    expectErrorCode(
      () => CashbackCategory.create({ accountId, name, rateBps: 100 }),
      "ACC-005"
    );
  });

  it.each([-1, 10001, 12.5, Number.NaN])(
    "rejects invalid rate %p with ACC-006",
    (rateBps) => {
      expectErrorCode(
        () =>
          CashbackCategory.create({ accountId, name: "Groceries", rateBps }),
        "ACC-006"
      );
    }
  );

  it.each([-1, Number.NaN])(
    "rejects invalid cap %p with ACC-007",
    (capPerMonth) => {
      expectErrorCode(
        () =>
          CashbackCategory.create({
            accountId,
            name: "Groceries",
            rateBps: 100,
            capPerMonth,
          }),
        "ACC-007"
      );
    }
  );

  it("mutators update fields and bump updatedAt", () => {
    const category = restored();

    category.rename("  Dining  ");
    expect(category.name).toBe("Dining");
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.setRate(250);
    expect(category.rateBps).toBe(250);
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.setCap(50000);
    expect(category.capPerMonth).toBe(50000);
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.setCap(undefined);
    expect(category.capPerMonth).toBeUndefined();
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.markDefault();
    expect(category.isDefault).toBe(true);
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.clearDefault();
    expect(category.isDefault).toBe(false);
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());

    category.placeAt(3);
    expect(category.position).toBe(3);
    expect(category.updatedAt.toMillis()).toBeGreaterThan(fixedDate.toMillis());
  });

  it("keeps updatedAt when placeAt does not move the category", () => {
    const category = restored({ position: 2 });

    category.placeAt(2);

    expect(category.position).toBe(2);
    expect(category.updatedAt.equals(fixedDate)).toBe(true);
  });

  it("invalid rename/setRate/setCap leaves fields and updatedAt unchanged", () => {
    const category = restored({ capPerMonth: 1000 });

    expectErrorCode(() => category.rename("   "), "ACC-005");
    expectErrorCode(() => category.setRate(10001), "ACC-006");
    expectErrorCode(() => category.setCap(-1), "ACC-007");

    expect(category.name).toBe("Groceries");
    expect(category.rateBps).toBe(100);
    expect(category.capPerMonth).toBe(1000);
    expect(category.updatedAt.equals(fixedDate)).toBe(true);
  });
});
