import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime, Interval } from "luxon";
import { Collaborator } from "../../domain/collaborator";
import { Journal, JournalId } from "../../domain/journal";
import { Repayment } from "../../domain/repayments";
import { RichJournal } from "../../domain/rich-journal";
import { Tag } from "../../domain/tag";
import {
  Transaction,
  TransactionId,
  TransactionStatus,
  TransactionType,
} from "../../domain/transactions";
import { mapRichJournalToJournalDetailedDto } from "./mappers";

const repayment = (
  id: string,
  amount: number,
  date: string,
  start: string,
  end: string
) =>
  Repayment.restore({
    id,
    accountId: "acc-1",
    journalId: "journal-1",
    amount,
    currency: "USD",
    date: DateTime.fromISO(date, { zone: "utc" }),
    statementPeriod: Interval.fromDateTimes(
      DateTime.fromISO(start, { zone: "utc" }),
      DateTime.fromISO(end, { zone: "utc" })
    ),
  });

const journalWith = (
  linkedAccountIds: string[],
  collaborators: Map<string, Collaborator> = new Map([
    ["owner-1", new Collaborator(new UserId("owner-1"), "owner")],
  ])
) =>
  Journal.restore({
    id: new JournalId("journal-1"),
    ownerId: new UserId("owner-1"),
    ownerEmail: Email.from("owner@example.com"),
    title: "Groceries",
    currency: "USD",
    tags: new Map([
      ["zeta-tag", new Tag("zeta tag")],
      ["alpha-tag", new Tag("alpha tag")],
    ]),
    accounts: new Map(
      linkedAccountIds.map((id) => [
        id,
        {
          accountId: new AccountId(id),
          ownerId: new UserId("owner-1"),
          createdAt: DateTime.utc(),
        },
      ])
    ),
    collaborators,
    repayments: [
      repayment("rep-2", 50, "2026-02-28", "2026-02-01", "2026-03-01"),
      repayment("rep-1", 100, "2026-01-31", "2026-01-01", "2026-02-01"),
    ],
    requiresApproval: false,
    isArchived: false,
    createdAt: DateTime.utc(),
    updatedAt: DateTime.utc(),
  });

const owner = {
  id: new UserId("owner-1"),
  email: Email.from("owner@example.com"),
  firstName: "Owner",
  lastName: "User",
};

const collaboratorUser = {
  id: new UserId("collab-1"),
  email: Email.from("collab@example.com"),
  firstName: "Collab",
  lastName: "User",
};

const transactionWith = (id: string, cashbackCategoryId?: CashbackCategoryId) =>
  Transaction.restore({
    id: new TransactionId(id),
    journalId: new JournalId("journal-1"),
    title: "Purchase",
    amount: 10,
    date: DateTime.utc(),
    account: new AccountId("acc-1"),
    type: TransactionType.EXPENSE,
    paidBy: new UserId("owner-1"),
    tags: [],
    status: TransactionStatus.AUTO_APPROVED,
    cashbackCategoryId,
  });

describe("mapRichJournalToJournalDetailedDto", () => {
  it("maps linked accounts that resolve", () => {
    const resolved = [
      {
        id: new AccountId("acc-1"),
        displayName: "Wallet",
        type: "cash",
        statementDay: 1,
        isActive: true,
        status: "active" as const,
        userId: new UserId("owner-1"),
      },
    ];

    const dto = mapRichJournalToJournalDetailedDto(
      new RichJournal(journalWith(["acc-1"]), []),
      [owner],
      resolved
    );

    expect(dto.accounts).toEqual([
      expect.objectContaining({
        accountId: "acc-1",
        displayName: "Wallet",
        isActive: true,
      }),
    ]);
  });

  it("skips a linked account that no longer resolves instead of crashing", () => {
    // acc-deleted was unlinked from the accounts table but the journal
    // still references it (no FK cascade) — the page must still load.
    const dto = mapRichJournalToJournalDetailedDto(
      new RichJournal(journalWith(["acc-1", "acc-deleted"]), []),
      [owner],
      [
        {
          id: new AccountId("acc-1"),
          displayName: "Wallet",
          type: "cash",
          statementDay: 1,
          isActive: true,
          status: "active" as const,
          userId: new UserId("owner-1"),
        },
      ]
    );

    expect(dto.accounts.map((a) => a.accountId)).toEqual(["acc-1"]);
  });

  it("keeps the statement period empty when there are no transactions", () => {
    const dto = mapRichJournalToJournalDetailedDto(
      new RichJournal(journalWith([]), []),
      [owner],
      []
    );
    expect(dto.accounts).toEqual([]);
    expect(dto.transactions).toEqual([]);
  });

  it("includes repayments as DTOs sorted by id", () => {
    const dto = mapRichJournalToJournalDetailedDto(
      new RichJournal(journalWith([]), []),
      [owner],
      []
    );
    expect(dto.repayments.map((r) => r.id)).toEqual(
      [...dto.repayments.map((r) => r.id)].sort()
    );
    expect(dto.repayments[0]).toEqual({
      id: "rep-1",
      accountId: "acc-1",
      currency: "USD",
      amount: 100,
      date: "2026-01-31",
      statementPeriodStart: "2026-01-01",
      statementPeriodEnd: "2026-02-01",
    });
  });

  it("sorts tags, accounts, collaborators and transactions by id", () => {
    const journal = journalWith(["acc-2", "acc-1"], new Map([
      ["owner-1", new Collaborator(new UserId("owner-1"), "owner")],
      ["collab-1", new Collaborator(new UserId("collab-1"), "read")],
    ]));
    const richJournal = new RichJournal(journal, [
      transactionWith("tx-2"),
      transactionWith("tx-1"),
    ]);
    const dto = mapRichJournalToJournalDetailedDto(
      richJournal,
      [owner, collaboratorUser],
      [
        {
          id: new AccountId("acc-2"),
          displayName: "Card",
          type: "card",
          statementDay: 1,
          isActive: true,
          status: "active" as const,
          userId: new UserId("owner-1"),
        },
        {
          id: new AccountId("acc-1"),
          displayName: "Wallet",
          type: "cash",
          statementDay: 1,
          isActive: true,
          status: "active" as const,
          userId: new UserId("owner-1"),
        },
      ]
    );
    const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
    expect(ids(dto.tags)).toEqual([...ids(dto.tags)].sort());
    expect(dto.accounts.map((a) => a.accountId)).toEqual([
      ...dto.accounts.map((a) => a.accountId),
    ].sort());
    expect(dto.accounts.map((a) => a.accountId)).toEqual(["acc-1", "acc-2"]);
    expect(dto.collaborators.map((c) => c.user.id)).toEqual([
      "collab-1",
      "owner-1",
    ]);
    expect(ids(dto.transactions)).toEqual([...ids(dto.transactions)].sort());
    expect(dto.tags.map((t) => t.id)).toEqual(["alpha-tag", "zeta-tag"]);
    expect(ids(dto.transactions)).toEqual(["tx-1", "tx-2"]);
  });

  it("maps account cashback categories and transaction cashbackCategoryId", () => {
    const categoryId = new CashbackCategoryId("c1");
    const dto = mapRichJournalToJournalDetailedDto(
      new RichJournal(journalWith(["acc-1", "acc-2"]), [
        transactionWith("tx-1", categoryId),
      ]),
      [owner],
      [
        {
          id: new AccountId("acc-1"),
          displayName: "Card",
          type: "credit",
          statementDay: 1,
          isActive: true,
          status: "active" as const,
          userId: new UserId("owner-1"),
        },
        {
          id: new AccountId("acc-2"),
          displayName: "Wallet",
          type: "cash",
          statementDay: 1,
          isActive: true,
          status: "active" as const,
          userId: new UserId("owner-1"),
        },
      ],
      {
        "acc-1": [
          {
            id: categoryId,
            name: "Dining",
            rateBps: 1000,
            isDefault: true,
          },
        ],
      }
    );

    expect(
      dto.accounts.find((account) => account.accountId === "acc-1")
        ?.cashbackCategories
    ).toEqual([
      { id: "c1", name: "Dining", rateBps: 1000, isDefault: true },
    ]);
    expect(
      dto.accounts.find((account) => account.accountId === "acc-2")
        ?.cashbackCategories
    ).toEqual([]);
    expect(dto.transactions[0].cashbackCategoryId).toBe("c1");
  });
});
