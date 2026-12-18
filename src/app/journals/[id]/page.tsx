import { Skeleton } from "@/components/ui/skeleton";
import { provideReportServices } from "@/modules/reports/reports.module";
import { DateTime } from "luxon";
import { Suspense } from "react";
import { FinanceJournalPageContent } from "./content";

async function JournalPageContent({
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

function JournalPageSkeleton() {
  return (
    <div className="p-6 space-y-6 w-full max-w-[1600px] overflow-auto mx-auto">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-9 w-20" />
      </div>
      <Skeleton className="h-[calc(100vh-16rem)] w-full" />
    </div>
  );
}

export default function FinanceJournalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<JournalPageSkeleton />}>
      <JournalPageContent params={params} />
    </Suspense>
  );
}
