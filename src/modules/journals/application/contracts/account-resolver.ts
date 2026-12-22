import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";

export interface AccountBasic {
  id: AccountId;
  displayName: string;
  type: string;
  statementDay: number;
  isActive: boolean;
  status: "active" | "inactive" | "expired";
  userId: UserId;
}

export interface JournalCashbackCategory {
  id: CashbackCategoryId;
  name: string;
  rateBps: number;
  isDefault: boolean;
}

export abstract class JournalAccountResolver {
  abstract resolveOne(id: AccountId): Promise<AccountBasic | undefined>;
  abstract resolveMany(ids: AccountId[]): Promise<AccountBasic[]>;
  abstract resolveCashbackCategories(
    accountIds: AccountId[]
  ): Promise<Record<string, JournalCashbackCategory[]>>;
}
