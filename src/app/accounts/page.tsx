import { Skeleton } from "@/components/ui/skeleton";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { headers } from "next/headers";
import { Suspense } from "react";
import { MyAccountPageContent } from "./content";

async function AccountsData() {
  const headerStore = await headers();
  const userId = await getCurrentUserId(headerStore);
  if (!userId) {
    return <MyAccountPageContent accounts={[]} monthlySpending={{}} />;
  }
  const accountService = provideAccountServices();
  const journalService = provideJournalServices();
  const [accounts, monthlySpending] = await Promise.all([
    accountService.getAccounts(userId),
    journalService.getMonthlySpendingByAccount(userId),
  ]);
  const spendingByAccount = Object.fromEntries(
    monthlySpending.map(({ accountId, amount, currency }) => [
      accountId,
      { amount, currency },
    ])
  );

  return (
    <MyAccountPageContent
      accounts={accounts}
      monthlySpending={spendingByAccount}
    />
  );
}

function AccountsPageSkeleton() {
  return (
    <div className="w-full p-6 grid lg:grid-cols-3 grid-cols-2 gap-2">
      <div className="col-span-2 lg:col-span-3 mb-4 flex flex-col gap-4 items-start">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-9 w-36" />
      </div>
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-24 w-full" />
      ))}
    </div>
  );
}

export default function MyAccountPage() {
  return (
    <Suspense fallback={<AccountsPageSkeleton />}>
      <AccountsData />
    </Suspense>
  );
}
