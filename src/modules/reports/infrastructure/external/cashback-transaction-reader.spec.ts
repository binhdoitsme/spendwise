import { JournalAccount } from "@/modules/journals/domain/account";
import { Journal, JournalId } from "@/modules/journals/domain/journal";
import {
  JournalRepository,
  TransactionRepository,
} from "@/modules/journals/domain/repositories";
import {
  Transaction,
  TransactionId,
  TransactionStatus,
  TransactionType,
} from "@/modules/journals/domain/transactions";
import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { DrizzleCashbackTransactionReader } from "./cashback-transaction-reader";

const userId = "user-1";
const ownerId = new UserId(userId);
const cardId = new AccountId("card-1");
const range = {
  start: DateTime.utc(2026, 12, 1),
  end: DateTime.utc(2027, 1, 1),
};

function makeJournal(id: string, accounts: AccountId[], currency = "USD") {
  const now = DateTime.utc();
  return Journal.restore({
    id: new JournalId(id),
    ownerId,
    ownerEmail: Email.from("owner@example.com"),
    title: id,
    currency,
    repayments: [],
    tags: new Map(),
    accounts: new Map(
      accounts.map((accountId) => [
        accountId.value,
        new JournalAccount(accountId, ownerId),
      ])
    ),
    collaborators: new Map(),
    requiresApproval: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  });
}

function makeTransaction(props: {
  id: string;
  journalId: JournalId;
  date?: DateTime;
  cashbackCategoryId?: string;
}) {
  return Transaction.restore({
    id: new TransactionId(props.id),
    journalId: props.journalId,
    title: `title-${props.id}`,
    amount: 1000,
    date: props.date ?? DateTime.utc(2026, 12, 5),
    account: cardId,
    type: TransactionType.EXPENSE,
    paidBy: ownerId,
    tags: [],
    status: TransactionStatus.APPROVED,
    notes: undefined,
    categoryId: undefined,
    cashbackCategoryId: props.cashbackCategoryId
      ? new CashbackCategoryId(props.cashbackCategoryId)
      : undefined,
  });
}

describe("DrizzleCashbackTransactionReader", () => {
  it("reads only journals containing the account, scoped to the caller", async () => {
    const j1 = makeJournal("j1", [cardId], "USD");
    const j2 = makeJournal("j2", [], "USD");
    // j3 is linked to the card but the caller lost access, so findByUser
    // never returns it.
    const j3 = makeJournal("j3", [cardId], "EUR");

    const findByUser = jest.fn().mockResolvedValue([j1, j2]);
    const findBy = jest
      .fn()
      .mockImplementation(async (journalId: JournalId) => {
        if (journalId.equals(j1.id)) {
          return [
            makeTransaction({
              id: "tx-1",
              journalId: j1.id,
              cashbackCategoryId: "cat-1",
            }),
            makeTransaction({ id: "tx-2", journalId: j1.id }),
          ];
        }
        if (journalId.equals(j2.id)) {
          return [makeTransaction({ id: "tx-j2", journalId: j2.id })];
        }
        return [makeTransaction({ id: "tx-j3", journalId: j3.id })];
      });

    const reader = new DrizzleCashbackTransactionReader(
      { findByUser } as unknown as JournalRepository,
      { findBy } as unknown as TransactionRepository
    );

    const result = await reader.findByAccountInRange(userId, cardId, range);

    expect(findByUser).toHaveBeenCalledWith(
      expect.objectContaining({ value: userId })
    );
    expect(findBy).toHaveBeenCalledTimes(1);
    expect(findBy).toHaveBeenCalledWith(
      j1.id,
      { accountIds: [cardId], dateRange: range },
      { orderBy: "date", orderDesc: false }
    );
    expect(result).toEqual([
      {
        transaction: {
          id: "tx-1",
          title: "title-tx-1",
          date: "2026-12-05",
          amount: 1000,
          type: "EXPENSE",
          cashbackCategoryId: "cat-1",
        },
        currency: "USD",
      },
      {
        transaction: {
          id: "tx-2",
          title: "title-tx-2",
          date: "2026-12-05",
          amount: 1000,
          type: "EXPENSE",
          cashbackCategoryId: undefined,
        },
        currency: "USD",
      },
    ]);
    const ids = result.map((entry) => entry.transaction.id);
    expect(ids).not.toContain("tx-j2");
    expect(ids).not.toContain("tx-j3");
  });
});
