import { Skeleton } from "@/components/ui/skeleton";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { provideReportServices } from "@/modules/reports/reports.module";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccountDetailContent } from "./content";

async function AccountDetailData({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  const headerStore = await headers();
  const userId = await getCurrentUserId(headerStore);
  if (!userId) {
    notFound();
  }
  const account = await provideAccountServices().getAccount(id, userId);
  if (!account) {
    notFound();
  }
  const [summary, transactions, cashback] = await Promise.all([
    provideReportServices().getMonthlyAccountSummary({ accountId: id }),
    provideJournalServices().getTransactionsByAccount(userId, id),
    // Only credit cards have cashback categories and a cashback summary.
    account.type === "credit"
      ? provideReportServices().getCashbackMonthSummary({
          accountId: id,
          userId,
        })
      : Promise.resolve(undefined),
  ]);
  return (
    <AccountDetailContent
      account={account}
      summary={summary}
      transactions={transactions}
      cashback={cashback}
    />
  );
}

function AccountDetailSkeleton() {
  return (
    <div className="w-full p-6 space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AccountDetailSkeleton />}>
      <AccountDetailData params={params} />
    </Suspense>
  );
}
