import { AccountId } from "@/modules/shared/domain/identifiers";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";
import { DateTime } from "luxon";
import { CashbackTransactionInput } from "../../domain/cashback";

export interface CashbackTransactionWithCurrency {
  transaction: CashbackTransactionInput;
  currency: ISOCurrency;
}

export abstract class CashbackTransactionReader {
  abstract findByAccountInRange(
    userId: string,
    accountId: AccountId,
    range: { start: DateTime; end: DateTime }
  ): Promise<CashbackTransactionWithCurrency[]>;
}
