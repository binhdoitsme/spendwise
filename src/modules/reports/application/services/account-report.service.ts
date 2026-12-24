import { JournalId } from "@/modules/journals/domain/journal";
import { AccountId } from "@/modules/shared/domain/identifiers";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";
import { DateTime, Interval } from "luxon";
import { CashbackTransactionInput, computeCashbackMonth } from "../../domain/cashback";
import { reportErrors } from "../../domain/errors";
import {
  AccountReportRepository,
  JournalReportRepository,
} from "../../domain/repositories";
import { AccountBasic, AccountResolver } from "../contracts/account-resolver";
import { CashbackCategoryReader } from "../contracts/cashback-categories";
import { CashbackTransactionReader } from "../contracts/cashback-transactions";
import { JournalResolver } from "../contracts/journal-resolver";
import {
  AccountSummaryDto,
  AccountSummaryQueryInput,
  CashbackMonthQueryInput,
  CashbackMonthSummaryDto,
  JournalSummaryDto,
  JournalSummaryQueryInput,
  MonthlySpend,
  PaymentDue,
} from "../dto/dtos.types";

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export class ReportServices {
  constructor(
    private readonly accountReportRepository: AccountReportRepository,
    private readonly journalReportRepository: JournalReportRepository,
    private readonly accountResolver: AccountResolver,
    private readonly journalResolver: JournalResolver,
    private readonly cashbackTransactionReader: CashbackTransactionReader,
    private readonly cashbackCategoryReader: CashbackCategoryReader
  ) {}

  async getMonthlyAccountSummary(
    specs: AccountSummaryQueryInput
  ): Promise<AccountSummaryDto> {
    const accountIds = specs.journalId
      ? await this.journalResolver
          .resolveOne(new JournalId(specs.journalId))
          .then((journal) => journal?.accountIds)
      : specs.accountId
      ? [new AccountId(specs.accountId)]
      : undefined;
    if (!accountIds) {
      throw reportErrors.accountIdNotProvided;
    }
    const period = specs.period
      ? Interval.fromDateTimes(
          DateTime.fromISO(specs.period.start, { zone: "utc" }),
          DateTime.fromISO(specs.period.end, { zone: "utc" })
        )
      : undefined;
    const monthlyReports =
      await this.accountReportRepository.getMonthlyAccountReports({
        accountIds,
        period,
        accountTypes: specs.accountTypes ?? ["credit", "loan", "debit", "cash"],
      });
    const accounts = await this.accountResolver
      .resolveMany(accountIds)
      .then((accounts) =>
        accounts.reduce(
          (current, next) => ({ ...current, [next.id.value]: next }),
          {} as Record<string, AccountBasic>
        )
      );
    const monthlySpends: MonthlySpend[] = monthlyReports.map((report) => ({
      account: {
        displayName: accounts[report.accountId.value].displayName,
        type: accounts[report.accountId.value].type,
      },
      month: report.period.start!.toFormat("yyyy-MM"),
      period: {
        start: report.period.start!.toISODate()!,
        end: report.period.end!.toISODate()!,
      },
      spentAmount: report.amount,
      creditLimit: report.limit,
    }));

    let upcomingDues: PaymentDue[] = monthlyReports
      .filter((report) => !!report.dueDate)
      .map((report) => ({
        account: {
          id: report.accountId.value,
          displayName: accounts[report.accountId.value].displayName,
          type: accounts[report.accountId.value].type,
        },
        statementPeriod: {
          start: report.period.start!.toISODate()!,
          end: report.period.end!.toISODate()!,
        },
        statementMonth: report.period.start!.toFormat("yyyyMM"),
        dueAmount: report.amount,
        dueDate: report.dueDate!.toISODate()!,
        isPaidOff: report.repaymentStatus,
      }));

    // Latest statement month first, then earliest due date within that month.
    upcomingDues = upcomingDues.sort((a, b) => {
      const byMonth = b.statementMonth.localeCompare(a.statementMonth);
      return byMonth || a.dueDate.localeCompare(b.dueDate);
    });

    return {
      monthlySpends,
      upcomingDues,
    };
  }

  async getMonthlySummary(
    specs: JournalSummaryQueryInput
  ): Promise<JournalSummaryDto> {
    const journalId = new JournalId(specs.journalId);
    const month = DateTime.fromFormat(specs.month, "yyyyMM", { zone: "utc" });
    const summary = await this.journalReportRepository.getMonthlyJournalSummary(
      {
        month,
        journalId,
      }
    );
    const prevMonthSummary =
      await this.journalReportRepository.getMonthlyJournalSummary({
        month: month.minus({ months: 1 }),
        journalId,
      });
    const journal = (await this.journalResolver.resolveOne(journalId))!;
    const accounts = await this.accountResolver.resolveMany(journal.accountIds);
    return {
      accounts: accounts.map((account) => ({
        id: account.id.value,
        name: account.displayName,
        value: summary?.amountsByAccount?.get(account.id.value)?.amount ?? 0,
      })),
      currency: journal.currency,
      month: specs.month,
      spendingTags: Array.from(summary?.amountsByTag.entries() ?? []).map(
        ([tag, amount]) => ({ name: tag, amount: amount.amount })
      ),
      spentChange:
        (summary?.total?.amount ?? 0) - (prevMonthSummary?.total?.amount ?? 0),
      totalSpent: summary?.total?.amount ?? 0,
    };
  }

  async getCashbackMonthSummary(
    input: CashbackMonthQueryInput & { userId: string }
  ): Promise<CashbackMonthSummaryDto> {
    const month = input.month ?? DateTime.utc().toFormat("yyyy-MM");
    if (!MONTH_PATTERN.test(month)) {
      throw reportErrors.invalidMonth;
    }
    const start = DateTime.fromFormat(month, "yyyy-MM", {
      zone: "utc",
    }).startOf("month");
    const end = start.plus({ months: 1 });

    const accountId = new AccountId(input.accountId);
    const account = await this.accountResolver.resolveOne(accountId);
    if (!account || account.userId !== input.userId) {
      throw { code: 404, message: "Account not found" };
    }
    if (account.type !== "credit") {
      throw reportErrors.notCreditAccount;
    }

    const categories = await this.cashbackCategoryReader.findByAccount(
      accountId
    );
    const entries = await this.cashbackTransactionReader.findByAccountInRange(
      input.userId,
      accountId,
      { start, end }
    );

    const rules = categories.map(({ id, name, rateBps, capPerMonth }) => ({
      id,
      name,
      rateBps,
      capPerMonth,
    }));
    const defaultCategoryId = categories.find(
      (category) => category.isDefault
    )?.id;

    // Never add amounts across currencies: one rules pass per journal currency.
    const byCurrency = new Map<string, CashbackTransactionInput[]>();
    for (const entry of entries) {
      const group = byCurrency.get(entry.currency) ?? [];
      group.push(entry.transaction);
      byCurrency.set(entry.currency, group);
    }

    const currencies = Array.from(byCurrency.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, transactions]) => {
        const result = computeCashbackMonth({
          transactions,
          categories: rules,
          defaultCategoryId,
          currency: currency as ISOCurrency,
        });
        const matched = new Map(
          result.rows.map((row) => [row.txId, row] as const)
        );
        return {
          currency,
          spent: result.spent,
          cashback: result.cashback,
          effective: result.effective,
          perCategory: result.perCategory,
          transactions: transactions
            .slice()
            .sort(
              (a, b) =>
                a.date.localeCompare(b.date) || a.id.localeCompare(b.id)
            )
            .map((transaction) => {
              const row = matched.get(transaction.id);
              return {
                id: transaction.id,
                title: transaction.title,
                date: transaction.date,
                amount: transaction.amount,
                type: transaction.type,
                cashbackAmount: row?.cashbackAmount ?? 0,
                categoryId: row?.categoryId,
                rateBps: row?.rateBps,
                fromDefault: row?.fromDefault ?? false,
                capped: row?.capped ?? false,
              };
            }),
        };
      });

    return {
      month,
      categories,
      currencies,
    };
  }
}
