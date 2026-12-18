import { AccountId, SpendingCategoryId, UserId } from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { Journal, JournalId } from "./journal";
import { Transaction, TransactionStatus, TransactionType } from "./transactions";

describe("Transaction category unlinking (domain)", () => {
  const makeTransaction = () =>
    Transaction.restore({
      id: (() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { TransactionId } = require("./transactions");
        return new TransactionId();
      })(),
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
      categoryId: new SpendingCategoryId(),
    });

  it("clears categoryId when edit explicitly sets it to undefined", () => {
    const tx = makeTransaction();
    expect(tx.categoryId).toBeDefined();

    tx.edit({ categoryId: undefined });

    expect(tx.categoryId).toBeUndefined();
  });

  it("keeps categoryId when edit omits categoryId", () => {
    const tx = makeTransaction();
    const before = tx.categoryId;

    tx.edit({ title: "Dinner" });

    expect(tx.categoryId).toBe(before);
  });

  it("can change categoryId to a different category", () => {
    const tx = makeTransaction();
    const next = new SpendingCategoryId();

    tx.edit({ categoryId: next });

    expect(tx.categoryId?.equals(next)).toBe(true);
  });

  it("Journal type import compiles (sanity)", () => {
    expect(typeof Journal).toBe("function");
  });
});
