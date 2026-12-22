import { CashbackCategoryRepository } from "@/modules/accounts/domain/repositories";
import { AccountId } from "@/modules/shared/domain/identifiers";
import {
  CashbackCategoryBasic,
  CashbackCategoryReader,
} from "../../application/contracts/cashback-categories";

export class DrizzleReportCashbackCategoryReader
  implements CashbackCategoryReader
{
  constructor(
    private readonly cashbackCategoryRepository: CashbackCategoryRepository
  ) {}

  async findByAccount(
    accountId: AccountId
  ): Promise<CashbackCategoryBasic[]> {
    const categories = await this.cashbackCategoryRepository.findByAccount(
      accountId
    );
    return categories.map((category) => ({
      id: category.id.value,
      name: category.name,
      rateBps: category.rateBps,
      capPerMonth: category.capPerMonth,
      isDefault: category.isDefault,
    }));
  }
}
