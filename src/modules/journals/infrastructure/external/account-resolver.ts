import { AccountId } from "@/modules/shared/domain/identifiers";
import {
  AccountBasic,
  JournalAccountResolver,
  JournalCashbackCategory,
} from "../../application/contracts/account-resolver";
import {
  AccountRepository,
  CashbackCategoryRepository,
} from "@/modules/accounts/domain/repositories";
import {
  AccountType,
  CreditAccountData,
} from "@/modules/accounts/domain/account";

export class DrizzleJournalAccountResolver implements JournalAccountResolver {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly cashbackCategoryRepository: CashbackCategoryRepository
  ) {}

  async resolveOne(id: AccountId): Promise<AccountBasic | undefined> {
    const account = await this.accountRepository.findById(id);
    if (!account) {
      return undefined;
    }
    return {
      id,
      displayName: account.getDisplayName(),
      type: account.type,
      isActive: account.isActive,
      status: account.getStatus(),
      userId: account.userId,
      statementDay:
        account.type === AccountType.CREDIT
          ? (account.data as CreditAccountData).statementDay
          : 1,
    };
  }

  async resolveMany(ids: AccountId[]): Promise<AccountBasic[]> {
    const accounts = await this.accountRepository.findAllByIds(ids);
    return accounts.map((account) => ({
      id: account.id,
      displayName: account.getDisplayName(),
      type: account.type,
      isActive: account.isActive,
      status: account.getStatus(),
      userId: account.userId,
      statementDay:
        account.type === AccountType.CREDIT
          ? (account.data as CreditAccountData).statementDay
          : 1,
    }));
  }

  async resolveCashbackCategories(
    accountIds: AccountId[]
  ): Promise<Record<string, JournalCashbackCategory[]>> {
    const entries = await Promise.all(
      accountIds.map(async (id) => {
        const categories = await this.cashbackCategoryRepository.findByAccount(
          id
        );
        const resolved: JournalCashbackCategory[] = categories.map(
          (category) => ({
            id: category.id,
            name: category.name,
            rateBps: category.rateBps,
            isDefault: category.isDefault,
          })
        );
        return [id.value, resolved] as const;
      })
    );
    return Object.fromEntries(entries);
  }
}
