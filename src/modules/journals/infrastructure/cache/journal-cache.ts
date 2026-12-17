"use cache: remote";

import { cacheLife, cacheTag } from "next/cache";
import { JournalDetailedDto } from "../../application/dto/dtos.types";
import { provideJournalServices } from "../../journal.module";

export async function getCachedJournalDetailed(
  journalId: string,
  userId: string
): Promise<JournalDetailedDto | undefined> {
  cacheLife({ revalidate: 60, expire: 3600 });
  const journal = await provideJournalServices()
    .getJournalById(journalId)
    .catch(() => undefined);
  if (!journal) {
    return undefined;
  }
  cacheTag(
    `journal:${journalId}`,
    `user:${userId}`,
    ...journal.accounts.map((account) => `account:${account.accountId}`),
    ...new Set(
      journal.transactions.flatMap((transaction) =>
        transaction.categoryId
          ? [`category:${transaction.categoryId}`]
          : []
      )
    )
  );
  return journal;
}
