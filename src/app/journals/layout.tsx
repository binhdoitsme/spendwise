import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { JournalListProvider } from "@/modules/journals/presentation/contexts/journal-list.context";
import { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "My Finance Journals | SpendWise",
};

async function JournalListShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerStore = await headers();
  const userId = await getCurrentUserId(headerStore);
  const journalServices = provideJournalServices();
  const journals = await journalServices.listJournals(userId!);
  return (
    <JournalListProvider initialState={journals}>
      {children}
    </JournalListProvider>
  );
}

function JournalListSkeleton() {
  return (
    <div className="p-6 space-y-6 w-full max-w-[1000px] max-h-screen mx-auto">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-9 w-36" />
      <div className="space-y-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}

export default function JournalListLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<JournalListSkeleton />}>
      <JournalListShell>{children}</JournalListShell>
    </Suspense>
  );
}
