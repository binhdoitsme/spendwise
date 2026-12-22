import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { JournalId } from "./journal";
import {
  Transaction,
  TransactionId,
  TransactionStatus,
  TransactionType,
} from "./transactions";

describe("Transaction cashback category unlinking (domain)", () => {
  const makeTransaction = () =>
    Transaction.restore({
      id: new TransactionId(),
      journalId: new JournalId(),
      title: "Lunch",
      amount: 50000,
      date: DateTime.utc(),
      account: new AccountId(),
      type: TransactionType.EXPENSE,
      paidBy: new UserId(),
      tags: [],
      status: TransactionStatus.AUTO_APPROVED,
      notes: undefined,
      cashbackCategoryId: new CashbackCategoryId(),
    });

  it("clears cashbackCategoryId when edit explicitly sets it to undefined", () => {
    const tx = makeTransaction();
    expect(tx.cashbackCategoryId).toBeDefined();

    tx.edit({ cashbackCategoryId: undefined });

    expect(tx.cashbackCategoryId).toBeUndefined();
  });

  it("keeps cashbackCategoryId when edit omits cashbackCategoryId", () => {
    const tx = makeTransaction();
    const before = tx.cashbackCategoryId;

    tx.edit({ title: "Dinner" });

    expect(tx.cashbackCategoryId).toBe(before);
  });

  it("preserves a supplied CashbackCategoryId on restore", () => {
    const id = new CashbackCategoryId("c1");
    const tx = Transaction.restore({
      id: new TransactionId(),
      journalId: new JournalId(),
      title: "Lunch",
      amount: 50000,
      date: DateTime.utc(),
      account: new AccountId(),
      type: TransactionType.EXPENSE,
      paidBy: new UserId(),
      tags: [],
      status: TransactionStatus.AUTO_APPROVED,
      cashbackCategoryId: id,
    });

    expect(tx.cashbackCategoryId?.value).toBe("c1");
    expect(tx.cashbackCategoryId?.equals(id)).toBe(true);
  });

  it("preserves a supplied CashbackCategoryId on create", () => {
    const id = new CashbackCategoryId("c1");
    const tx = Transaction.create(
      {
        journalId: new JournalId(),
        title: "Lunch",
        amount: 50000,
        date: DateTime.utc(),
        account: new AccountId(),
        type: TransactionType.EXPENSE,
        paidBy: new UserId(),
        tags: [],
        cashbackCategoryId: id,
      },
      { requiresApproval: false }
    );

    expect(tx.cashbackCategoryId?.value).toBe("c1");
  });
});
