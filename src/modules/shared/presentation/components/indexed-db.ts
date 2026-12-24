import { JournalDetailedDto } from "@/modules/journals/application/dto/dtos.types";
import Dexie from "dexie";

export interface IndexedDbJournal
  extends Omit<JournalDetailedDto, "transactions"> {
  etag: string;
}

export interface IndexedDbTransaction {
  id: string;
  accountId: string;
  amount: number;
  date: string;
  notes?: string;
  paidBy: string;
  status: string;
  tags: string[];
  title: string;
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  categoryId?: string; // Optional field for spending categories
  cashbackCategoryId?: string; // Stored, not indexed
  journalId: string;
}

class _SpendwiseDexie extends Dexie {
  journals!: Dexie.Table<IndexedDbJournal, string>;
  transactions!: Dexie.Table<IndexedDbTransaction, string>;

  constructor() {
    super("SpendWise");
    this.version(2).stores({
      transactions:
        "id, accountId, amount, date, notes, paidBy, status, tags, title, type, categoryId, journalId",
      journals:
        "id, etag, ownerId, ownerEmail, ownerFirstName, ownerLastName, title, currency, isArchived, tags, accounts, collaborators",
    });
  }
}

export type SpendwiseDexie = _SpendwiseDexie;
export const spendwiseIDb: SpendwiseDexie = new _SpendwiseDexie();

/**
 * Clear the offline cache and leave the connection ready for reuse.
 *
 * db.delete() closes the connection and disables auto-open, so the
 * singleton would reject every later operation with DatabaseClosedError
 * (e.g. after signing out and back in). Reopening restores auto-open.
 */
export async function resetSpendwiseIDb(): Promise<void> {
  spendwiseIDb.close();
  await spendwiseIDb.delete();
  await spendwiseIDb.open();
}
