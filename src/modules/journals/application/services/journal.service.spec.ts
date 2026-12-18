import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { Collaborator } from "../../domain/collaborator";
import { Journal, JournalId } from "../../domain/journal";
import { RichJournal } from "../../domain/rich-journal";
import {
  JournalRepository,
  TransactionRepository,
} from "../../domain/repositories";
import {
  Transaction,
  TransactionId,
  TransactionStatus,
  TransactionType,
} from "../../domain/transactions";
import { JournalAccountResolver } from "../contracts/account-resolver";
import { JournalUserResolver } from "../contracts/user-resolver";
import { JournalServices } from "./journal.service";

function makeJournal() {
  const createdAt = DateTime.utc();
  return Journal.restore({
    id: new JournalId("j1"),
    ownerId: new UserId("owner-1"),
    ownerEmail: Email.from("owner-1@example.com"),
    title: "Trip",
    currency: "USD",
    repayments: [],
    tags: new Map(),
    accounts: new Map(),
    collaborators: new Map<string, Collaborator>([
      ["owner-1", new Collaborator(new UserId("owner-1"), "owner")],
      ["writer-1", new Collaborator(new UserId("writer-1"), "write")],
      ["reader-1", new Collaborator(new UserId("reader-1"), "read")],
    ]),
    requiresApproval: false,
    isArchived: false,
    createdAt,
    updatedAt: createdAt,
  });
}

function makeTransaction() {
  return Transaction.restore({
    id: new TransactionId("t1"),
    journalId: new JournalId("j1"),
    title: "Coffee",
    amount: 5,
    date: DateTime.utc(),
    account: new AccountId("a1"),
    type: TransactionType.EXPENSE,
    paidBy: new UserId("owner-1"),
    tags: [],
    status: TransactionStatus.AUTO_APPROVED,
  });
}

describe("JournalServices access guard", () => {
  let journal: Journal;
  let transaction: Transaction;
  let service: JournalServices;

  const journalRepository = {
    findById: jest.fn(),
    findByIdWithTransactions: jest.fn(),
    findByUser: jest.fn(),
    save: jest.fn(),
  };
  const transactionRepository = {
    findById: jest.fn(),
    findAllByIds: jest.fn(),
    findBy: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
  };
  const userResolver = {
    resolveOne: jest.fn(),
    resolveOneByEmail: jest.fn(),
    resolveMany: jest.fn(),
  };
  const accountResolver = {
    resolveOne: jest.fn(),
    resolveMany: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    journal = makeJournal();
    transaction = makeTransaction();
    journalRepository.findById.mockResolvedValue(journal);
    journalRepository.findByIdWithTransactions.mockImplementation(
      async () => new RichJournal(journal, [])
    );
    journalRepository.findByUser.mockResolvedValue([journal]);
    journalRepository.save.mockResolvedValue(undefined);
    transactionRepository.findById.mockResolvedValue(transaction);
    transactionRepository.findBy.mockResolvedValue([]);
    transactionRepository.save.mockResolvedValue(undefined);
    transactionRepository.delete.mockResolvedValue(undefined);
    userResolver.resolveMany.mockResolvedValue(
      ["owner-1", "writer-1", "reader-1"].map((id) => ({
        id: new UserId(id),
        email: Email.from(`${id}@example.com`),
        firstName: id,
        lastName: "User",
      }))
    );
    accountResolver.resolveMany.mockResolvedValue([]);

    service = new JournalServices(
      journalRepository as unknown as JournalRepository,
      transactionRepository as unknown as TransactionRepository,
      userResolver as unknown as JournalUserResolver,
      accountResolver as unknown as JournalAccountResolver
    );
  });

  it("returns the journal to any member", async () => {
    await expect(service.getJournalById("j1", "reader-1")).resolves.toMatchObject(
      { id: "j1" }
    );
  });

  it("hides a journal from non-members with 404", async () => {
    await expect(service.getJournalById("j1", "stranger")).rejects.toMatchObject(
      { code: 404 }
    );
  });

  it("refuses writes from read collaborators with 403", async () => {
    await expect(
      service.addTags("j1", ["x"], "reader-1")
    ).rejects.toMatchObject({ code: 403 });
    expect(journalRepository.save).not.toHaveBeenCalled();
  });

  it("allows writes from write collaborators", async () => {
    await expect(
      service.addTags("j1", ["x"], "writer-1")
    ).resolves.toBeUndefined();
    expect(journal.hasTag("x")).toBe(true);
  });

  it("allows writes from the owner", async () => {
    await expect(
      service.addTags("j1", ["x"], "owner-1")
    ).resolves.toBeUndefined();
    expect(journal.hasTag("x")).toBe(true);
  });

  it("hides transactions of a journal from non-members with 404", async () => {
    await expect(
      service.getTransactionsByJournalId(
        "j1",
        {},
        { orderBy: "date", orderDesc: true },
        "stranger"
      )
    ).rejects.toMatchObject({ code: 404 });
  });

  it("returns transactions of a journal to members", async () => {
    await expect(
      service.getTransactionsByJournalId(
        "j1",
        {},
        { orderBy: "date", orderDesc: true },
        "reader-1"
      )
    ).resolves.toEqual([]);
  });

  it("still hides missing journals when userId is omitted", async () => {
    journalRepository.findById.mockResolvedValue(undefined);
    await expect(service.addTags("missing", ["x"])).rejects.toMatchObject({
      code: 404,
    });
  });

  it("does not enforce membership when userId is omitted", async () => {
    await expect(service.addTags("j1", ["x"])).resolves.toBeUndefined();
    expect(journal.hasTag("x")).toBe(true);
  });

  it("refuses editing a transaction in a journal where the caller only has read access", async () => {
    await expect(
      service.editTransaction("t1", { title: "Lunch" }, "reader-1")
    ).rejects.toMatchObject({ code: 403 });
    expect(transactionRepository.save).not.toHaveBeenCalled();
  });

  it("allows editing a transaction for a write collaborator", async () => {
    await expect(
      service.editTransaction("t1", { title: "Lunch" }, "writer-1")
    ).resolves.toBeUndefined();
    expect(transaction.title).toBe("Lunch");
  });

  it("refuses deleting a transaction for a read collaborator", async () => {
    await expect(
      service.deleteTransaction("reader-1", "t1")
    ).rejects.toMatchObject({ code: 403 });
    expect(transactionRepository.delete).not.toHaveBeenCalled();
  });

  it("allows deleting a transaction for a write collaborator", async () => {
    await expect(
      service.deleteTransaction("writer-1", "t1")
    ).resolves.toBeUndefined();
    expect(transactionRepository.delete).toHaveBeenCalledWith(transaction.id);
  });

  it("hides a journal from non-members inviting collaborators", async () => {
    await expect(
      service.inviteCollaborator({
        journalId: "j1",
        userId: "stranger",
        email: "friend@example.com",
        permission: "read",
      })
    ).rejects.toMatchObject({ code: 404 });
  });

  it("refuses collaborator invites from non-owners", async () => {
    await expect(
      service.inviteCollaborator({
        journalId: "j1",
        userId: "writer-1",
        email: "friend@example.com",
        permission: "read",
      })
    ).rejects.toMatchObject({ code: 403 });
  });
});
