import { JournalServices } from "@/modules/journals/application/services/journal.service";
import { JournalAccessChecker } from "../../application/contracts/journal-access-checker";

export class JournalServiceAccessChecker implements JournalAccessChecker {
  constructor(private readonly journalService: JournalServices) {}

  async ensureAccess(
    journalId: string,
    userId: string,
    options: { write?: boolean } = {}
  ): Promise<void> {
    await this.journalService.ensureJournalAccess(journalId, userId, options);
  }
}
