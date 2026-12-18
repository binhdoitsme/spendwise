import { JournalId } from "@/modules/journals/domain/journal";
import { SpendingCategoryId } from "@/modules/shared/domain/identifiers";
import { ISOCurrency } from "@/modules/shared/presentation/currencies";
import { JournalAccessChecker } from "../contracts/journal-access-checker";
import { SpendingCategoryRepository } from "../../domain/repositories";
import {
  SpendingCategory,
  SpendingCategoryType,
} from "../../domain/spending-category";
import { mapToSpendingCategoryDto } from "../dto/dtos.types";

export class SpendingCategoryServices {
  constructor(
    private readonly spendingCategoryRepository: SpendingCategoryRepository,
    private readonly journalAccessChecker: JournalAccessChecker
  ) {}

  async getSpendingCategoriesByJournal(journalId: string, userId: string) {
    await this.journalAccessChecker.ensureAccess(journalId, userId);
    const spendingCategories =
      await this.spendingCategoryRepository.findByJournal(
        new JournalId(journalId)
      );
    return {
      spendingCategories: spendingCategories.map(mapToSpendingCategoryDto),
    };
  }

  async addSpendingCategory(
    journalId: string,
    name: string,
    limit: number,
    currency: string,
    userId: string
  ) {
    await this.journalAccessChecker.ensureAccess(journalId, userId, {
      write: true,
    });
    const spendingCategory = SpendingCategory.new(
      new JournalId(journalId),
      name,
      SpendingCategoryType.Monthly,
      {
        amount: limit,
        currency: currency as ISOCurrency,
      }
    );

    await this.spendingCategoryRepository.save(spendingCategory);

    return {
      id: spendingCategory.id.value,
    };
  }

  async deleteSpendingCategory(spendingCategoryId: string, userId: string) {
    const spendingCategory = await this.spendingCategoryRepository.findById(
      new SpendingCategoryId(spendingCategoryId)
    );
    if (!spendingCategory) {
      throw new Error("Spending category not found");
    }
    await this.journalAccessChecker.ensureAccess(
      spendingCategory.journalId.value,
      userId,
      { write: true }
    );
    await this.spendingCategoryRepository.deleteById(spendingCategory.id);
  }
}
