import { AccountId } from "@/modules/shared/domain/identifiers";

export interface CashbackCategoryBasic {
  id: string;
  name: string;
  rateBps: number;
  capPerMonth?: number;
  isDefault: boolean;
}

export abstract class CashbackCategoryReader {
  abstract findByAccount(
    accountId: AccountId
  ): Promise<CashbackCategoryBasic[]>;
}
