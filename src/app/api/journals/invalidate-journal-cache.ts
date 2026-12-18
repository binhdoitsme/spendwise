import { revalidateTag } from "next/cache";

export function invalidateJournalCache(
  journalId?: string,
  extraTags: string[] = []
): void {
  const tags = new Set([
    ...(journalId ? [`journal:${journalId}`] : []),
    ...extraTags,
  ]);
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (error) {
      console.error(`Failed to revalidate cache tag ${tag}:`, error);
    }
  }
}
