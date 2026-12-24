import { AccountId } from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { CashbackTransactionInput } from "../../domain/cashback";
import {
  AccountReportRepository,
  JournalReportRepository,
} from "../../domain/repositories";
import { AccountBasic, AccountResolver } from "../contracts/account-resolver";
import {
  CashbackCategoryBasic,
  CashbackCategoryReader,
} from "../contracts/cashback-categories";
import {
  CashbackTransactionReader,
  CashbackTransactionWithCurrency,
} from "../contracts/cashback-transactions";
import { JournalResolver } from "../contracts/journal-resolver";
import { ReportServices } from "./account-report.service";

const cardId = new AccountId("card-1");
const userId = "user-1";
const month = "2026-12";

const account: AccountBasic = {
  id: cardId,
  displayName: "Credit Card",
  type: "credit",
  userId,
};

const categories: CashbackCategoryBasic[] = [
  {
    id: "restaurant",
    name: "Restaurant",
    rateBps: 1000,
    capPerMonth: 50,
    isDefault: false,
  },
  { id: "everyday", name: "Everyday", rateBps: 30, isDefault: true },
];

function entry(
  transaction: Partial<CashbackTransactionInput> & { id: string },
  currency: "USD" | "VND" | "EUR" = "USD"
): CashbackTransactionWithCurrency {
  return {
    transaction: {
      title: `title-${transaction.id}`,
      date: "2026-12-01",
      amount: 100,
      type: "EXPENSE",
      ...transaction,
    },
    currency,
  };
}

function buildService(
  options: {
    account?: AccountBasic;
    categories?: CashbackCategoryBasic[];
    transactions?: CashbackTransactionWithCurrency[];
  } = {}
) {
  const accountResolver = {
    resolveOne: jest
      .fn()
      .mockResolvedValue(
        "account" in options ? options.account : account
      ),
    resolveMany: jest.fn(),
  } as unknown as AccountResolver;
  const cashbackCategoryReader = {
    findByAccount: jest
      .fn()
      .mockResolvedValue(options.categories ?? categories),
  } as unknown as CashbackCategoryReader;
  const cashbackTransactionReader = {
    findByAccountInRange: jest
      .fn()
      .mockResolvedValue(options.transactions ?? []),
  } as unknown as CashbackTransactionReader;

  const service = new ReportServices(
    {} as AccountReportRepository,
    {} as JournalReportRepository,
    accountResolver,
    {} as JournalResolver,
    cashbackTransactionReader,
    cashbackCategoryReader
  );

  return {
    service,
    accountResolver,
    cashbackCategoryReader,
    cashbackTransactionReader,
  };
}

function queriedRange(mock: CashbackTransactionReader["findByAccountInRange"]) {
  const range = jest.mocked(mock).mock.calls[0][2];
  return { start: range.start.toISO(), end: range.end.toISO() };
}

describe("ReportServices.getCashbackMonthSummary", () => {
  it("returns categories and per-currency cashback for an owned credit card", async () => {
    const { service, cashbackCategoryReader } = buildService({
      transactions: [
        entry({
          id: "t-transfer",
          date: "2026-12-04",
          amount: 300,
          type: "TRANSFER",
        }),
        entry({ id: "t-default", date: "2026-12-03", amount: 2000 }),
        entry({
          id: "t-income",
          date: "2026-12-01",
          amount: 500,
          type: "INCOME",
        }),
        entry({
          id: "t-matched",
          date: "2026-12-02",
          amount: 1000,
          cashbackCategoryId: "restaurant",
        }),
      ],
    });

    const summary = await service.getCashbackMonthSummary({
      accountId: cardId.value,
      month,
      userId,
    });

    expect(cashbackCategoryReader.findByAccount).toHaveBeenCalledWith(cardId);
    expect(summary.month).toBe(month);
    expect(summary.categories).toEqual(categories);
    expect(summary.currencies).toHaveLength(1);

    const [usd] = summary.currencies;
    expect(usd.currency).toBe("USD");
    expect(usd.spent).toBe(3000);
    expect(usd.cashback).toBe(56);
    expect(usd.effective).toBe(2944);
    expect(usd.perCategory).toEqual([
      { categoryId: "restaurant", earned: 50, capped: true },
      { categoryId: "everyday", earned: 6, capped: false },
    ]);
    expect(usd.transactions).toEqual([
      {
        id: "t-income",
        title: "title-t-income",
        date: "2026-12-01",
        amount: 500,
        type: "INCOME",
        cashbackAmount: 0,
        categoryId: undefined,
        rateBps: undefined,
        fromDefault: false,
        capped: false,
      },
      {
        id: "t-matched",
        title: "title-t-matched",
        date: "2026-12-02",
        amount: 1000,
        type: "EXPENSE",
        cashbackAmount: 50,
        categoryId: "restaurant",
        rateBps: 1000,
        fromDefault: false,
        capped: true,
      },
      {
        id: "t-default",
        title: "title-t-default",
        date: "2026-12-03",
        amount: 2000,
        type: "EXPENSE",
        cashbackAmount: 6,
        categoryId: "everyday",
        rateBps: 30,
        fromDefault: true,
        capped: false,
      },
      {
        id: "t-transfer",
        title: "title-t-transfer",
        date: "2026-12-04",
        amount: 300,
        type: "TRANSFER",
        cashbackAmount: 0,
        categoryId: undefined,
        rateBps: undefined,
        fromDefault: false,
        capped: false,
      },
    ]);
  });

  it("leaves an expense unmatched when no category or default applies", async () => {
    const { service } = buildService({
      categories: [
        {
          id: "restaurant",
          name: "Restaurant",
          rateBps: 1000,
          isDefault: false,
        },
      ],
      transactions: [entry({ id: "t-1", amount: 1000 })],
    });

    const summary = await service.getCashbackMonthSummary({
      accountId: cardId.value,
      month,
      userId,
    });

    expect(summary.currencies[0].transactions[0]).toMatchObject({
      id: "t-1",
      cashbackAmount: 0,
      categoryId: undefined,
      rateBps: undefined,
      fromDefault: false,
      capped: false,
    });
    expect(summary.currencies[0].cashback).toBe(0);
    expect(summary.currencies[0].effective).toBe(1000);
  });

  it("rejects 404 for a missing account without reading cashback data", async () => {
    const { service, cashbackCategoryReader, cashbackTransactionReader } =
      buildService({ account: undefined });

    await expect(
      service.getCashbackMonthSummary({
        accountId: cardId.value,
        month,
        userId,
      })
    ).rejects.toEqual({ code: 404, message: "Account not found" });

    expect(cashbackCategoryReader.findByAccount).not.toHaveBeenCalled();
    expect(
      cashbackTransactionReader.findByAccountInRange
    ).not.toHaveBeenCalled();
  });

  it("rejects 404 for an account owned by another user", async () => {
    const { service, cashbackCategoryReader, cashbackTransactionReader } =
      buildService({ account: { ...account, userId: "user-2" } });

    await expect(
      service.getCashbackMonthSummary({
        accountId: cardId.value,
        month,
        userId,
      })
    ).rejects.toEqual({ code: 404, message: "Account not found" });

    expect(cashbackCategoryReader.findByAccount).not.toHaveBeenCalled();
    expect(
      cashbackTransactionReader.findByAccountInRange
    ).not.toHaveBeenCalled();
  });

  it("rejects REPORT-001 for a non-credit account", async () => {
    const { service } = buildService({
      account: { ...account, type: "debit" },
    });

    await expect(
      service.getCashbackMonthSummary({
        accountId: cardId.value,
        month,
        userId,
      })
    ).rejects.toMatchObject({ code: "REPORT-001" });
  });

  it.each(["2026-13", "2026-1"])(
    "rejects REPORT-002 for the invalid month %s",
    async (badMonth) => {
      const { service } = buildService();

      await expect(
        service.getCashbackMonthSummary({
          accountId: cardId.value,
          month: badMonth,
          userId,
        })
      ).rejects.toMatchObject({ code: "REPORT-002" });
    }
  );

  it("defaults to the current UTC month and queries its window", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-12-15T10:00:00Z"));
    try {
      const { service, cashbackTransactionReader } = buildService();

      const summary = await service.getCashbackMonthSummary({
        accountId: cardId.value,
        userId,
      });

      expect(summary.month).toBe("2026-12");
      expect(
        cashbackTransactionReader.findByAccountInRange
      ).toHaveBeenCalledWith(userId, cardId, expect.anything());
      expect(
        queriedRange(cashbackTransactionReader.findByAccountInRange)
      ).toEqual({
        start: DateTime.utc(2026, 12, 1).toISO(),
        end: DateTime.utc(2027, 1, 1).toISO(),
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it("queries the window of an explicit month", async () => {
    const { service, cashbackTransactionReader } = buildService();

    await service.getCashbackMonthSummary({
      accountId: cardId.value,
      month: "2026-03",
      userId,
    });

    expect(queriedRange(cashbackTransactionReader.findByAccountInRange)).toEqual(
      { start: DateTime.utc(2026, 3, 1).toISO(), end: DateTime.utc(2026, 4, 1).toISO() }
    );
  });

  it("groups mixed currencies separately and applies the cap per group", async () => {
    const { service } = buildService({
      categories: [
        {
          id: "flat",
          name: "Flat",
          rateBps: 1000,
          capPerMonth: 1000,
          isDefault: true,
        },
      ],
      transactions: [
        entry({ id: "usd-1", amount: 20000 }, "USD"),
        entry({ id: "vnd-1", amount: 20000 }, "VND"),
      ],
    });

    const summary = await service.getCashbackMonthSummary({
      accountId: cardId.value,
      month,
      userId,
    });

    expect(summary.currencies.map((group) => group.currency)).toEqual([
      "USD",
      "VND",
    ]);
    for (const group of summary.currencies) {
      expect(group.spent).toBe(20000);
      expect(group.cashback).toBe(1000);
      expect(group.effective).toBe(19000);
    }
  });

  it("returns no currency groups but keeps categories when there are no transactions", async () => {
    const { service } = buildService({ transactions: [] });

    const summary = await service.getCashbackMonthSummary({
      accountId: cardId.value,
      month,
      userId,
    });

    expect(summary.currencies).toEqual([]);
    expect(summary.categories).toEqual(categories);
  });
});
