import { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { Journal, JournalId } from "../../../domain/journal";
import { DrizzleJournalRepository } from "./journal.repository";

describe("DrizzleJournalRepository.save", () => {
  it("saves a newly created journal with no repayments", async () => {
    const journal = Journal.create({
      ownerId: new UserId("owner-id"),
      ownerEmail: Email.from("test@email.com"),
      title: "Test Journal",
      currency: "USD",
    });
    expect(journal.repayments).toHaveLength(0);

    // The journal insert is awaited, so the transaction callback still runs
    // even though the later inserts/deletes are pushed as promises. Chain
    // values() back to the insert builder so the real Drizzle empty-values
    // check fires synchronously, exactly as it would against Postgres.
    const insertChain = {
      values: jest.fn(),
      onConflictDoUpdate: jest.fn(),
      onConflictDoNothing: jest.fn(),
    };
    insertChain.values.mockImplementation((v: unknown) => {
      if (Array.isArray(v) && v.length === 0) {
        throw new Error("values() must be called with at least one value");
      }
      return insertChain;
    });
    insertChain.onConflictDoUpdate.mockReturnValue(Promise.resolve());
    insertChain.onConflictDoNothing.mockReturnValue(Promise.resolve());

    const tx = {
      insert: jest.fn(() => insertChain),
      delete: jest.fn(() => ({
        where: jest.fn(() => Promise.resolve()),
      })),
    };

    const dbInstance = {
      transaction: jest.fn(async (cb: (tx: unknown) => Promise<void>) =>
        cb(tx)
      ),
    };

    const repository = new DrizzleJournalRepository(
      dbInstance as never
    );

    await expect(repository.save(journal)).resolves.toBeUndefined();

    // Non-empty guard: the repayments insert must never be called with []
    expect(insertChain.values).not.toHaveBeenCalledWith([]);
    expect(journal.createdAt).toBeInstanceOf(DateTime);
  });
});

describe("DrizzleJournalRepository.findByIdWithTransactions", () => {
  const journalRow = (id: string) => ({
    id,
    ownerId: "owner-id",
    ownerEmail: "owner@email.com",
    title: `Journal ${id}`,
    currency: "USD",
    requiresApproval: false,
    isArchived: false,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    accounts: [],
    collaborators: [],
    tags: [],
    repayments: [],
  });

  const transactionRow = (id: string, journalId: string) => ({
    id,
    journalId,
    title: `Transaction ${id}`,
    amount: 10,
    date: new Date("2026-01-02T00:00:00Z"),
    account: "account-id",
    type: "EXPENSE",
    paidBy: "owner-id",
    tags: [],
    status: "AUTO_APPROVED",
    notes: null,
    categoryId: null,
  });

  it("returns only the transactions belonging to the journal", async () => {
    const dialect = new PgDialect();
    const journalRows = [journalRow("journal-a"), journalRow("journal-b")];
    const transactionRows = [
      transactionRow("tx-a", "journal-a"),
      transactionRow("tx-b", "journal-b"),
    ];
    const dbInstance = {
      query: {
        journals: {
          findFirst: jest.fn(async (args?: { where?: SQL }) => {
            if (!args?.where) {
              return journalRows[0];
            }
            const { params } = dialect.sqlToQuery(args.where);
            return journalRows.find((row) => row.id === params[0]);
          }),
        },
        transactions: {
          findMany: jest.fn(
            async (args: { where?: SQL; limit?: number; offset?: number } = {}) => {
              let rows = [...transactionRows];
              if (args.where) {
                const { sql, params } = dialect.sqlToQuery(args.where);
                if (sql.includes('"journal_id"')) {
                  rows = rows.filter((row) => row.journalId === params[0]);
                }
              }
              if (args.offset) {
                rows = rows.slice(args.offset);
              }
              if (args.limit !== undefined) {
                rows = rows.slice(0, args.limit);
              }
              return rows;
            }
          ),
        },
      },
    };
    const repository = new DrizzleJournalRepository(dbInstance as never);

    const result = await repository.findByIdWithTransactions(
      new JournalId("journal-a")
    );

    expect(result?.transactions.map((t) => t.id.value)).toEqual(["tx-a"]);
  });
});
