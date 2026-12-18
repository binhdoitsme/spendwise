"use cache: remote";

import { cacheLife, cacheTag } from "next/cache";
import { JournalDetailedDto } from "../../application/dto/dtos.types";
import { provideJournalServices } from "../../journal.module";

function isNotFoundError(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 404;
}

export async function getCachedJournalDetailed(
  journalId: string,
  userId: string
): Promise<JournalDetailedDto | undefined> {
  cacheLife({ revalidate: 60, expire: 3600 });
  let journal: JournalDetailedDto;
  try {
    journal = await provideJournalServices().getJournalById(journalId, userId);
  } catch (error) {
    if (isNotFoundError(error)) {
      // Tag the cached 404 too: inviting a collaborator invalidates
      // journal/user tags, which should drop this entry as well.
      cacheTag(`journal:${journalId}`, `user:${userId}`);
      return undefined;
    }
    throw error;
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
