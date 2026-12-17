export abstract class JournalAccessChecker {
  abstract ensureAccess(
    journalId: string,
    userId: string,
    options?: { write?: boolean }
  ): Promise<void>;
}
