import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime, Interval } from "luxon";
import { JournalAccount } from "../../domain/account";
import { Collaborator } from "../../domain/collaborator";
import { Repayment } from "../../domain/repayments";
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
  resolveCashbackCategories: jest.fn(),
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
  accountResolver.resolveCashbackCategories.mockResolvedValue({});

  service = new JournalServices(
    journalRepository as unknown as JournalRepository,
    transactionRepository as unknown as TransactionRepository,
    userResolver as unknown as JournalUserResolver,
    accountResolver as unknown as JournalAccountResolver
  );
});

describe("JournalServices access guard", () => {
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

const accountBasic = (overrides: Record<string, unknown> = {}) => ({
  id: new AccountId("a1"),
  displayName: "Visa (**** 1234)",
  type: "credit",
  statementDay: 15,
  isActive: true,
  status: "active",
  userId: new UserId("owner-1"),
  ...overrides,
});

function journalWithAccount(repayments: Repayment[] = []) {
  const base = makeJournal();
  return Journal.restore({
    id: base.id,
    ownerId: base.ownerId,
    ownerEmail: base.ownerEmail,
    title: base.title,
    currency: base.currency,
    repayments,
    tags: new Map(),
    accounts: new Map([
      ["a1", new JournalAccount(new AccountId("a1"), new UserId("owner-1"))],
    ]),
    collaborators: new Map(base.collaborators),
    requiresApproval: base.requiresApproval,
    isArchived: base.isArchived,
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
  });
}

function repaymentForCard() {
  return Repayment.restore({
    id: "r1",
    date: DateTime.utc(),
    accountId: "a1",
    journalId: "j1",
    statementPeriod: Interval.fromDateTimes(
      DateTime.utc(2026, 11, 1),
      DateTime.utc(2026, 11, 30)
    ),
    amount: 10,
    currency: "USD",
  });
}

describe("JournalServices card guards", () => {
  it("rejects creating a transaction with an expired account", async () => {
    accountResolver.resolveOne.mockResolvedValue(
      accountBasic({ status: "expired" })
    );

    await expect(
      service.createTransaction(
        "j1",
        {
          journalId: "j1",
          title: "Lunch",
          amount: 5,
          date: "2026-12-01",
          account: "a1",
          type: "EXPENSE",
          paidBy: "owner-1",
        },
        "owner-1"
      )
    ).rejects.toMatchObject({ code: 400 });
    expect(transactionRepository.save).not.toHaveBeenCalled();
  });

  it("refuses to link an account owned by someone else", async () => {
    accountResolver.resolveOne.mockResolvedValue(
      accountBasic({ userId: new UserId("someone-else") })
    );

    await expect(
      service.linkAccount(
        { id: "j1", accountId: "a1", ownerId: "owner-1" },
        "owner-1"
      )
    ).rejects.toMatchObject({ code: "TX-008" });
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(journal.hasAccount(new AccountId("a1"))).toBe(false);
  });

  it("links the caller's own account", async () => {
    accountResolver.resolveOne.mockResolvedValue(accountBasic());

    await expect(
      service.linkAccount(
        { id: "j1", accountId: "a1", ownerId: "owner-1" },
        "owner-1"
      )
    ).resolves.toBeUndefined();
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(journal.hasAccount(new AccountId("a1"))).toBe(true);
  });

  it("refuses to unlink an account used by transactions", async () => {
    const linked = journalWithAccount();
    journalRepository.findById.mockResolvedValue(linked);
    journalRepository.findByIdWithTransactions.mockResolvedValue(
      new RichJournal(linked, [makeTransaction()])
    );

    await expect(
      service.unlinkAccount("j1", "a1", "owner-1")
    ).rejects.toMatchObject({ code: "TX-006" });
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(linked.hasAccount(new AccountId("a1"))).toBe(true);
  });

  it("refuses to unlink an account that has repayments", async () => {
    const linked = journalWithAccount([repaymentForCard()]);
    journalRepository.findById.mockResolvedValue(linked);
    journalRepository.findByIdWithTransactions.mockResolvedValue(
      new RichJournal(linked, [])
    );

    await expect(
      service.unlinkAccount("j1", "a1", "owner-1")
    ).rejects.toMatchObject({ code: "TX-006" });
    expect(journalRepository.save).not.toHaveBeenCalled();
    expect(linked.hasAccount(new AccountId("a1"))).toBe(true);
  });

  it("unlinks a card with no transactions or repayments", async () => {
    const linked = journalWithAccount();
    journalRepository.findById.mockResolvedValue(linked);
    journalRepository.findByIdWithTransactions.mockResolvedValue(
      new RichJournal(linked, [])
    );

    await expect(
      service.unlinkAccount("j1", "a1", "owner-1")
    ).resolves.toBeUndefined();
    expect(journalRepository.save).toHaveBeenCalledTimes(1);
    expect(linked.hasAccount(new AccountId("a1"))).toBe(false);
  });
});

function journalWithId(id: string, linksCard: boolean, currency = "USD") {
  const base = makeJournal();
  return Journal.restore({
    id: new JournalId(id),
    ownerId: base.ownerId,
    ownerEmail: base.ownerEmail,
    title: base.title,
    currency,
    repayments: [],
    tags: new Map(),
    accounts: linksCard
      ? new Map([
          [
            "a1",
            new JournalAccount(new AccountId("a1"), new UserId("owner-1")),
          ],
        ])
      : new Map(),
    collaborators: new Map(base.collaborators),
    requiresApproval: base.requiresApproval,
    isArchived: base.isArchived,
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
  });
}

function cardTransaction(
  id: string,
  journalId: string,
  date: DateTime
): Transaction {
  return Transaction.restore({
    id: new TransactionId(id),
    journalId: new JournalId(journalId),
    title: `Transaction ${id}`,
    amount: 10,
    date,
    account: new AccountId("a1"),
    type: TransactionType.EXPENSE,
    paidBy: new UserId("owner-1"),
    tags: [],
    status: TransactionStatus.AUTO_APPROVED,
  });
}

describe("JournalServices.getMonthlySpendingByAccount", () => {
  it("sums the month's transactions per linked account across accessible journals", async () => {
    const j1 = journalWithId("j1", true, "USD");
    const j2 = journalWithId("j2", true, "USD");
    journalRepository.findByUser.mockResolvedValue([j1, j2]);
    transactionRepository.findBy.mockImplementation(
      async (journalId: JournalId) =>
        journalId.value === "j1"
          ? [cardTransaction("t1", "j1", DateTime.utc(2026, 12, 10))]
          : journalId.value === "j2"
            ? [cardTransaction("t2", "j2", DateTime.utc(2026, 12, 12))]
            : []
    );

    const result = await service.getMonthlySpendingByAccount(
      "owner-1",
      DateTime.utc(2026, 12, 1)
    );

    expect(result).toEqual([{ accountId: "a1", amount: 20, currency: "USD" }]);
    for (const [, specs] of transactionRepository.findBy.mock.calls) {
      expect(specs).toEqual({
        dateRange: { start: DateTime.utc(2026, 12, 1), end: DateTime.utc(2027, 1, 1) },
      });
    }
  });

  it("ignores transactions on accounts no accessible journal links", async () => {
    journalRepository.findByUser.mockResolvedValue([journalWithId("j3", false)]);
    transactionRepository.findBy.mockResolvedValue([
      cardTransaction("t1", "j3", DateTime.utc(2026, 12, 10)),
    ]);

    await expect(
      service.getMonthlySpendingByAccount("owner-1", DateTime.utc(2026, 12, 1))
    ).resolves.toEqual([]);
  });
});

describe("JournalServices.getTransactionsByAccount", () => {
  it("returns the card's transactions across accessible journals, newest first", async () => {
    const j1 = journalWithId("j1", true, "USD");
    const j2 = journalWithId("j2", true, "EUR");
    const j3 = journalWithId("j3", false, "USD");
    const txJan = cardTransaction("t1", "j1", DateTime.utc(2026, 1, 15));
    const txFeb = cardTransaction("t2", "j2", DateTime.utc(2026, 2, 10));
    journalRepository.findByUser.mockResolvedValue([j1, j2, j3]);
    transactionRepository.findBy.mockImplementation(
      async (journalId: JournalId) =>
        journalId.value === "j1"
          ? [txJan]
          : journalId.value === "j2"
            ? [txFeb]
            : []
    );

    const result = await service.getTransactionsByAccount("owner-1", "a1");

    expect(result.map(({ id }) => id)).toEqual(["t2", "t1"]);
    expect(result.map(({ currency }) => currency)).toEqual(["EUR", "USD"]);
    expect(journalRepository.findByUser).toHaveBeenCalledWith(
      new UserId("owner-1")
    );
    expect(
      transactionRepository.findBy.mock.calls.map(([journalId]) => journalId.value)
    ).toEqual(["j1", "j2"]);
    for (const [, specs, options] of transactionRepository.findBy.mock.calls) {
      expect(specs).toEqual({ accountIds: [new AccountId("a1")] });
      expect(options).toEqual({ orderBy: "date", orderDesc: true });
    }
  });

  it("returns an empty list when no accessible journal links the account", async () => {
    journalRepository.findByUser.mockResolvedValue([journalWithId("j3", false)]);

    await expect(
      service.getTransactionsByAccount("owner-1", "a1")
    ).resolves.toEqual([]);
    expect(transactionRepository.findBy).not.toHaveBeenCalled();
  });
});

describe("JournalServices transaction cashback categories", () => {
  const diningCategory = () => ({
    id: new CashbackCategoryId("c1"),
    name: "Dining",
    rateBps: 1000,
    isDefault: false,
  });

  const createPayload = (overrides: Record<string, unknown> = {}) => ({
    journalId: "j1",
    title: "Lunch",
    amount: 5,
    date: "2026-12-01",
    account: "a1",
    type: "EXPENSE",
    paidBy: "owner-1",
    ...overrides,
  });

  const makeTransactionWithCashback = (categoryId?: string) =>
    Transaction.restore({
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
      cashbackCategoryId: categoryId
        ? new CashbackCategoryId(categoryId)
        : undefined,
    });

  it("stores a cashback category that belongs to the credit account on create", async () => {
    accountResolver.resolveOne.mockResolvedValue(accountBasic());
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [diningCategory()],
    });

    const dto = await service.createTransaction(
      "j1",
      createPayload({ cashbackCategoryId: "c1" }),
      "owner-1"
    );

    expect(dto.cashbackCategoryId).toBe("c1");
    expect(accountResolver.resolveCashbackCategories).toHaveBeenCalledWith([
      new AccountId("a1"),
    ]);
    const saved = transactionRepository.save.mock
      .calls[0][0] as Transaction;
    expect(saved.cashbackCategoryId?.value).toBe("c1");
  });

  it("rejects a cashback category on a non-credit account on create", async () => {
    accountResolver.resolveOne.mockResolvedValue(accountBasic({ type: "debit" }));

    await expect(
      service.createTransaction(
        "j1",
        createPayload({ cashbackCategoryId: "c1" }),
        "owner-1"
      )
    ).rejects.toMatchObject({ code: "TX-009" });
    expect(transactionRepository.save).not.toHaveBeenCalled();
    expect(accountResolver.resolveCashbackCategories).not.toHaveBeenCalled();
  });

  it("rejects a cashback category that does not belong to the account on create", async () => {
    accountResolver.resolveOne.mockResolvedValue(accountBasic());
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [diningCategory()],
    });

    await expect(
      service.createTransaction(
        "j1",
        createPayload({ cashbackCategoryId: "c2" }),
        "owner-1"
      )
    ).rejects.toMatchObject({ code: "TX-010" });
    expect(transactionRepository.save).not.toHaveBeenCalled();
  });

  it("accepts a cashback category for an income transaction on a credit account", async () => {
    accountResolver.resolveOne.mockResolvedValue(accountBasic());
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [diningCategory()],
    });

    const dto = await service.createTransaction(
      "j1",
      createPayload({ type: "INCOME", cashbackCategoryId: "c1" }),
      "owner-1"
    );

    expect(dto.cashbackCategoryId).toBe("c1");
    const saved = transactionRepository.save.mock
      .calls[0][0] as Transaction;
    expect(saved.cashbackCategoryId?.value).toBe("c1");
  });

  it("clears the stored cashback category when the account changes without a new one", async () => {
    transaction = makeTransactionWithCashback("c1");
    transactionRepository.findById.mockResolvedValue(transaction);
    accountResolver.resolveOne.mockResolvedValue(
      accountBasic({ id: new AccountId("a2") })
    );

    await service.editTransaction("t1", { account: "a2" }, "owner-1");

    expect(transaction.account.value).toBe("a2");
    expect(transaction.cashbackCategoryId).toBeUndefined();
    expect(accountResolver.resolveCashbackCategories).not.toHaveBeenCalled();
    expect(transactionRepository.save).toHaveBeenCalledTimes(1);
  });

  it("rejects an explicit cashback category that does not belong to the account on edit", async () => {
    transaction = makeTransactionWithCashback();
    transactionRepository.findById.mockResolvedValue(transaction);
    accountResolver.resolveOne.mockResolvedValue(accountBasic());
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [diningCategory()],
    });

    await expect(
      service.editTransaction("t1", { cashbackCategoryId: "c2" }, "owner-1")
    ).rejects.toMatchObject({ code: "TX-010" });
    expect(transactionRepository.save).not.toHaveBeenCalled();
  });

  it("clears the cashback category when edit sends an empty string", async () => {
    transaction = makeTransactionWithCashback("c1");
    transactionRepository.findById.mockResolvedValue(transaction);

    await service.editTransaction("t1", { cashbackCategoryId: "" }, "owner-1");

    expect(transaction.cashbackCategoryId).toBeUndefined();
    expect(accountResolver.resolveCashbackCategories).not.toHaveBeenCalled();
  });

  it("sets the cashback category when edit sends a valid id", async () => {
    transaction = makeTransactionWithCashback();
    transactionRepository.findById.mockResolvedValue(transaction);
    accountResolver.resolveOne.mockResolvedValue(accountBasic());
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [diningCategory()],
    });

    await service.editTransaction("t1", { cashbackCategoryId: "c1" }, "owner-1");

    expect(transaction.cashbackCategoryId?.value).toBe("c1");
    expect(accountResolver.resolveCashbackCategories).toHaveBeenCalledWith([
      new AccountId("a1"),
    ]);
  });

  it("rejects a cashback category on a non-credit effective account on edit", async () => {
    transaction = makeTransactionWithCashback();
    transactionRepository.findById.mockResolvedValue(transaction);
    accountResolver.resolveOne.mockResolvedValue(accountBasic({ type: "debit" }));

    await expect(
      service.editTransaction("t1", { cashbackCategoryId: "c1" }, "owner-1")
    ).rejects.toMatchObject({ code: "TX-009" });
    expect(transactionRepository.save).not.toHaveBeenCalled();
  });
});

describe("JournalServices.getJournalById cashback categories", () => {
  it("resolves and attaches cashback categories for the journal's accounts", async () => {
    const linked = journalWithAccount();
    journalRepository.findById.mockResolvedValue(linked);
    journalRepository.findByIdWithTransactions.mockResolvedValue(
      new RichJournal(linked, [])
    );
    accountResolver.resolveMany.mockResolvedValue([accountBasic()]);
    const categoryId = new CashbackCategoryId("c1");
    accountResolver.resolveCashbackCategories.mockResolvedValue({
      a1: [
        { id: categoryId, name: "Dining", rateBps: 1000, isDefault: true },
      ],
    });

    const dto = await service.getJournalById("j1", "owner-1");

    expect(accountResolver.resolveCashbackCategories).toHaveBeenCalledWith([
      new AccountId("a1"),
    ]);
    expect(dto.accounts).toHaveLength(1);
    expect(dto.accounts[0].cashbackCategories).toEqual([
      { id: "c1", name: "Dining", rateBps: 1000, isDefault: true },
    ]);
  });
});
