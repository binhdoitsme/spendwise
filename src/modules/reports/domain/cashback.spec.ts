import {
  CashbackCategoryRule,
  CashbackTransactionInput,
  computeCashbackMonth,
} from "./cashback";

const categories: CashbackCategoryRule[] = [
  { id: "restaurant", name: "Restaurant", rateBps: 1000, capPerMonth: 300000 },
  { id: "international", name: "International", rateBps: 1500, capPerMonth: 100000 },
  { id: "everyday", name: "Everyday", rateBps: 30 },
];

const tx = (
  overrides: Partial<CashbackTransactionInput> = {}
): CashbackTransactionInput => ({
  id: "tx",
  title: "t",
  date: "2026-12-01",
  amount: 100000,
  type: "EXPENSE",
  ...overrides,
});

const perCategory = (
  result: ReturnType<typeof computeCashbackMonth>,
  categoryId: string
) => result.perCategory.find((entry) => entry.categoryId === categoryId);

describe("computeCashbackMonth", () => {
  it("applies the assigned category rate", () => {
    const result = computeCashbackMonth({
      transactions: [tx({ amount: 200000, cashbackCategoryId: "restaurant" })],
      categories,
      currency: "VND",
    });

    expect(result.cashback).toBe(20000);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      categoryId: "restaurant",
      rateBps: 1000,
      cashbackAmount: 20000,
      fromDefault: false,
      capped: false,
    });
  });

  it("earns nothing when unset and there is no default", () => {
    const result = computeCashbackMonth({
      transactions: [tx({ amount: 500000 })],
      categories,
      currency: "VND",
    });

    expect(result.spent).toBe(500000);
    expect(result.cashback).toBe(0);
    expect(result.rows).toEqual([]);
  });

  it("falls back to the default category when unset", () => {
    const result = computeCashbackMonth({
      transactions: [tx({ amount: 1000000 })],
      categories,
      defaultCategoryId: "everyday",
      currency: "VND",
    });

    expect(result.cashback).toBe(3000);
    expect(result.rows[0]).toMatchObject({
      categoryId: "everyday",
      cashbackAmount: 3000,
      fromDefault: true,
    });
  });

  it("prefers an explicit category over the default", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({ amount: 100000, cashbackCategoryId: "restaurant" }),
      ],
      categories,
      defaultCategoryId: "everyday",
      currency: "VND",
    });

    expect(result.rows[0].categoryId).toBe("restaurant");
    expect(result.rows[0].fromDefault).toBe(false);
    expect(result.cashback).toBe(10000);
  });

  it("excludes income from spent, cashback and rows", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({
          type: "INCOME",
          amount: 500000,
          cashbackCategoryId: "international",
        }),
      ],
      categories,
      defaultCategoryId: "everyday",
      currency: "VND",
    });

    expect(result.spent).toBe(0);
    expect(result.cashback).toBe(0);
    expect(result.rows).toEqual([]);
  });

  it("truncates caps chronologically", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({
          id: "1",
          amount: 2500000,
          cashbackCategoryId: "restaurant",
          date: "2026-12-10",
        }),
        tx({
          id: "2",
          amount: 1000000,
          cashbackCategoryId: "restaurant",
          date: "2026-12-20",
        }),
        tx({
          id: "3",
          amount: 500000,
          cashbackCategoryId: "restaurant",
          date: "2026-12-30",
        }),
      ],
      categories,
      currency: "VND",
    });

    expect(result.rows.map((row) => row.cashbackAmount)).toEqual([
      250000, 50000, 0,
    ]);
    expect(result.rows.map((row) => row.capped)).toEqual([
      false, true, true,
    ]);
    expect(perCategory(result, "restaurant")).toEqual({
      categoryId: "restaurant",
      earned: 300000,
      capped: true,
    });
    expect(result.cashback).toBe(300000);
  });

  it("computes effective as spent minus cashback", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({ amount: 1000000, cashbackCategoryId: "everyday" }),
      ],
      categories,
      currency: "VND",
    });

    expect(result.effective).toBe(result.spent - result.cashback);
    expect(result.effective).toBe(997000);
  });

  it("does not flag a transaction that spends exactly the remaining cap", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({ amount: 1000000, cashbackCategoryId: "restaurant" }),
      ],
      categories: [
        { id: "restaurant", name: "Restaurant", rateBps: 1000, capPerMonth: 100000 },
      ],
      currency: "VND",
    });

    expect(result.rows[0].cashbackAmount).toBe(100000);
    expect(result.rows[0].capped).toBe(false);
    expect(perCategory(result, "restaurant")?.capped).toBe(false);
    expect(perCategory(result, "restaurant")?.earned).toBe(100000);
  });

  it("applies same-date transactions in ascending id order", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({
          id: "b",
          amount: 1000000,
          cashbackCategoryId: "restaurant",
          date: "2026-12-10",
        }),
        tx({
          id: "a",
          amount: 1000000,
          cashbackCategoryId: "restaurant",
          date: "2026-12-10",
        }),
      ],
      categories: [
        { id: "restaurant", name: "Restaurant", rateBps: 1000, capPerMonth: 100000 },
      ],
      currency: "VND",
    });

    expect(result.rows.map((row) => row.txId)).toEqual(["a", "b"]);
    expect(result.rows[0]).toMatchObject({ cashbackAmount: 100000, capped: false });
    expect(result.rows[1]).toMatchObject({ cashbackAmount: 0, capped: true });
  });

  it("falls back to the default when the explicit id is dangling", () => {
    const result = computeCashbackMonth({
      transactions: [
        tx({ amount: 1000000, cashbackCategoryId: "does-not-exist" }),
      ],
      categories,
      defaultCategoryId: "everyday",
      currency: "VND",
    });

    expect(result.cashback).toBe(3000);
    expect(result.rows[0]).toMatchObject({
      categoryId: "everyday",
      fromDefault: true,
    });
  });

  it("handles rate boundaries 0 and 10000 bps", () => {
    const rateCategories: CashbackCategoryRule[] = [
      { id: "none", name: "None", rateBps: 0 },
      { id: "full", name: "Full", rateBps: 10000 },
    ];

    const zero = computeCashbackMonth({
      transactions: [tx({ amount: 1000000, cashbackCategoryId: "none" })],
      categories: rateCategories,
      currency: "VND",
    });
    expect(zero.rows[0].cashbackAmount).toBe(0);
    expect(zero.cashback).toBe(0);

    const full = computeCashbackMonth({
      transactions: [tx({ amount: 1000000, cashbackCategoryId: "full" })],
      categories: rateCategories,
      currency: "VND",
    });
    expect(full.rows[0].cashbackAmount).toBe(1000000);
    expect(full.cashback).toBe(1000000);
  });

  it("rounds cashback half-up to the currency minor unit", () => {
    const vnd = computeCashbackMonth({
      transactions: [tx({ amount: 500, cashbackCategoryId: "tiny" })],
      categories: [{ id: "tiny", name: "Tiny", rateBps: 10 }],
      currency: "VND",
    });
    expect(vnd.rows[0].cashbackAmount).toBe(1);

    const usd = computeCashbackMonth({
      transactions: [tx({ amount: 1.005, cashbackCategoryId: "full" })],
      categories: [{ id: "full", name: "Full", rateBps: 10000 }],
      currency: "USD",
    });
    expect(usd.rows[0].cashbackAmount).toBe(1.01);

    const eur = computeCashbackMonth({
      transactions: [tx({ amount: 1.004, cashbackCategoryId: "full" })],
      categories: [{ id: "full", name: "Full", rateBps: 10000 }],
      currency: "EUR",
    });
    expect(eur.rows[0].cashbackAmount).toBe(1.0);
  });
});
