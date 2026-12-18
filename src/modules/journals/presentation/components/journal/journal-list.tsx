"use client";
import { Localizable } from "@/components/common/i18n";
import { JournalBasicDto } from "@/modules/journals/application/dto/dtos.types";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { JournalItem } from "./journal-item";
import { journalLabels } from "./labels";

type JournalListProps = {
  journals: JournalBasicDto[];
  currentUserEmail?: string;
} & Localizable;

export function JournalList({
  journals,
  currentUserEmail,
  language,
}: JournalListProps) {
  const router = useRouter();
  const labels = journalLabels[language];

  // `isPending` comes from the router's own transition, so it settles when the
  // navigation does (landed, redirected, aborted) and can never outlive it -
  // unlike a lock kept in local state, which stayed stuck on the cached page
  // after sign-out/sign-in. The clicked id may go stale, but it is only ever
  // read while `isPending` is true.
  const [isPending, startTransition] = useTransition();
  const [clickedId, setClickedId] = useState<string | null>(null);
  const navigatingToId = isPending ? clickedId : null;

  const handleNavigate = (journalId: string) => {
    if (isPending) {
      return;
    }
    setClickedId(journalId);
    startTransition(() => router.push(`/journals/${journalId}`));
  };

  return (
    <div className="grid grid-cols-2 gap-4">
      {journals.length === 0 ? (
        <p className="opacity-50 col-span-2">{labels.noJournals}</p>
      ) : (
        journals.map((journal) => (
          <JournalItem
            language={language}
            key={journal.id}
            journal={journal}
            isNavigating={navigatingToId === journal.id}
            onClick={() => handleNavigate(journal.id)}
            currentUserEmail={currentUserEmail}
          />
        ))
      )}
    </div>
  );
}
