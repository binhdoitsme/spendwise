import {
  JournalRepository,
  TransactionRepository,
} from "@/modules/journals/domain/repositories";
import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";
import { DateTime } from "luxon";
import {
  CashbackTransactionReader,
  CashbackTransactionWithCurrency,
} from "../../application/contracts/cashback-transactions";

export class DrizzleCashbackTransactionReader
  implements CashbackTransactionReader
{
  constructor(
    private readonly journalRepository: JournalRepository,
    private readonly transactionRepository: TransactionRepository
  ) {}

  async findByAccountInRange(
    userId: string,
    accountId: AccountId,
    range: { start: DateTime; end: DateTime }
  ): Promise<CashbackTransactionWithCurrency[]> {
    // Access is scoped to the caller: only journals the user can see.
    const journals = await this.journalRepository.findByUser(
      new UserId(userId)
    );
    const accessible = journals.filter((journal) =>
      journal.hasAccount(accountId)
    );

    const result: CashbackTransactionWithCurrency[] = [];
    for (const journal of accessible) {
      const transactions = await this.transactionRepository.findBy(
        journal.id,
        { accountIds: [accountId], dateRange: range },
        { orderBy: "date", orderDesc: false }
      );
      for (const transaction of transactions) {
        result.push({
          transaction: {
            id: transaction.id.value,
            title: transaction.title,
            date: transaction.date.toISODate()!,
            amount: transaction.amount,
            type: transaction.type,
            cashbackCategoryId: transaction.cashbackCategoryId?.value,
          },
          currency: journal.currency as ISOCurrency,
        });
      }
    }
    return result;
  }
}
