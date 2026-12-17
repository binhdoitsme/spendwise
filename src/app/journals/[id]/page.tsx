import { provideReportServices } from "@/modules/reports/reports.module";
import { DateTime } from "luxon";
import { FinanceJournalPageContent } from "./content";

export default async function FinanceJournalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  const accountReportServices = provideReportServices();
  const now = DateTime.now();
  const recent2Months = {
    start: now.startOf("month").minus({ months: 3 }).toISODate(),
    end: now.endOf("month").toISODate(),
  };
  const accountSummary = await accountReportServices.getMonthlyAccountSummary({
    journalId: id,
    period: recent2Months,
    accountTypes: ["credit", "loan"],
  });
  return <FinanceJournalPageContent id={id} accountSummary={accountSummary} />;
}
