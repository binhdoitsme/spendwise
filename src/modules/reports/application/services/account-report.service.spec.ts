import { JournalId } from "@/modules/journals/domain/journal";
import { AccountId } from "@/modules/shared/domain/identifiers";
import { AccountReportRepository } from "../../domain/repositories";
import { MonthlyAccountReport } from "../../domain/account-report";
import { AccountResolver } from "../contracts/account-resolver";
import { JournalResolver } from "../contracts/journal-resolver";
import { ReportServices } from "./account-report.service";
import { DateTime, Interval } from "luxon";

const accountId = new AccountId("acc-1");

function reportFor(statementMonth: DateTime) {
  const period = Interval.fromDateTimes(
    statementMonth.startOf("month"),
    statementMonth.endOf("month")
  );
  return new MonthlyAccountReport(
    accountId,
    new JournalId("journal-1"),
    { amount: 100000, currency: "VND" },
    period,
    false,
    period.end!.plus({ days: 5 })
  );
}

describe("ReportServices.getMonthlyAccountSummary", () => {
  it("returns due amounts with the latest statement month first", async () => {
    const now = DateTime.now().startOf("month");
    const months = [
      now.minus({ months: 2 }),
      now.minus({ months: 1 }),
      now,
    ];

    const accountReportRepository = {
      getMonthlyAccountReports: jest.fn().mockResolvedValue(months.map(reportFor)),
    } as unknown as AccountReportRepository;
    const accountResolver = {
      resolveMany: jest.fn().mockResolvedValue([
        { id: accountId, displayName: "Credit Card", type: "credit" },
      ]),
    } as unknown as AccountResolver;
    const service = new ReportServices(
      accountReportRepository,
      {} as never,
      accountResolver,
      {} as JournalResolver
    );

    const summary = await service.getMonthlyAccountSummary({
      accountId: accountId.value,
    });

    expect(summary.upcomingDues.map((due) => due.statementMonth)).toEqual(
      months
        .slice()
        .reverse()
        .map((month) => month.toFormat("yyyyMM"))
    );
  });
});
