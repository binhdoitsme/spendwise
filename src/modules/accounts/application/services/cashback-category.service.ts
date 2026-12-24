import {
  AccountId,
  CashbackCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { Account, AccountType } from "../../domain/account";
import { CashbackCategory } from "../../domain/cashback-category";
import { accountErrors } from "../../domain/errors";
import {
  AccountRepository,
  CashbackCategoryRepository,
} from "../../domain/repositories";
import {
  CashbackCategoryCreateInput,
  CashbackCategoryDto,
  CashbackCategoryEditInput,
  CashbackCategorySaveInput,
} from "../dto/dtos.types";
import { mapCashbackCategoryToDto } from "../dto/mappers";

export class CashbackCategoryService {
  constructor(
    private readonly categoryRepository: CashbackCategoryRepository,
    private readonly accountRepository: AccountRepository
  ) {}

  async list(
    accountId: string,
    userId: string
  ): Promise<CashbackCategoryDto[]> {
    await this.getOwnCreditAccount(accountId, userId);
    const categories = await this.categoryRepository.findByAccount(
      new AccountId(accountId)
    );
    return categories.map(mapCashbackCategoryToDto);
  }

  async create(
    accountId: string,
    input: CashbackCategoryCreateInput,
    userId: string
  ): Promise<{ categoryId: string }> {
    const account = await this.getOwnCreditAccount(accountId, userId);
    const existing = await this.categoryRepository.findByAccount(account.id);
    const nextPosition =
      existing.reduce(
        (max, category) => Math.max(max, category.position),
        -1
      ) + 1;
    const category = CashbackCategory.create({
      accountId: account.id,
      name: input.name,
      rateBps: input.rateBps,
      capPerMonth: input.capPerMonth,
      position: nextPosition,
    });
    await this.categoryRepository.save(category);
    return { categoryId: category.id.value };
  }

  async edit(
    accountId: string,
    categoryId: string,
    input: CashbackCategoryEditInput,
    userId: string
  ): Promise<void> {
    await this.getOwnCreditAccount(accountId, userId);
    const category = await this.getOwnCategory(accountId, categoryId);
    if (input.name !== undefined) {
      category.rename(input.name);
    }
    if (input.rateBps !== undefined) {
      category.setRate(input.rateBps);
    }
    if (input.capPerMonth === null) {
      category.setCap(undefined);
    } else if (input.capPerMonth !== undefined) {
      category.setCap(input.capPerMonth);
    }
    if (input.isDefault === true) {
      category.markDefault();
    } else if (input.isDefault === false) {
      category.clearDefault();
    }
    await this.categoryRepository.save(category);
  }

  async remove(
    accountId: string,
    categoryId: string,
    userId: string
  ): Promise<void> {
    await this.getOwnCreditAccount(accountId, userId);
    const category = await this.getOwnCategory(accountId, categoryId);
    await this.categoryRepository.delete(category.id);
  }

  async saveAll(
    accountId: string,
    input: CashbackCategorySaveInput,
    userId: string
  ): Promise<CashbackCategoryDto[]> {
    const account = await this.getOwnCreditAccount(accountId, userId);
    this.validateSaveInput(input);
    const existing = await this.categoryRepository.findByAccount(account.id);
    const existingById = new Map(
      existing.map((category) => [category.id.value, category])
    );
    const seenIds = new Set<string>();
    const desired: CashbackCategory[] = [];
    let defaultCount = 0;

    for (const [index, item] of input.categories.entries()) {
      const isDefault = item.isDefault === true;
      if (isDefault) {
        defaultCount += 1;
      }
      const capPerMonth =
        item.capPerMonth === null ? undefined : item.capPerMonth;

      if (item.id !== undefined) {
        if (seenIds.has(item.id)) {
          throw accountErrors.duplicateCashbackCategoryId;
        }
        seenIds.add(item.id);
        const category = existingById.get(item.id);
        if (!category) {
          throw { code: 404, message: "Cashback category not found" };
        }
        if (item.name.trim() !== category.name) {
          category.rename(item.name);
        }
        if (item.rateBps !== category.rateBps) {
          category.setRate(item.rateBps);
        }
        if (capPerMonth !== category.capPerMonth) {
          category.setCap(capPerMonth);
        }
        if (isDefault !== category.isDefault) {
          if (isDefault) {
            category.markDefault();
          } else {
            category.clearDefault();
          }
        }
        category.placeAt(index);
        desired.push(category);
      } else {
        desired.push(
          CashbackCategory.create({
            accountId: account.id,
            name: item.name,
            rateBps: item.rateBps,
            capPerMonth,
            isDefault,
            position: index,
          })
        );
      }
    }

    if (defaultCount > 1) {
      throw accountErrors.multipleDefaultCashbackCategories;
    }

    const keptIds = new Set(desired.map((category) => category.id.value));
    const removedIds = existing
      .filter((category) => !keptIds.has(category.id.value))
      .map((category) => category.id);
    await this.categoryRepository.replaceAll(account.id, desired, removedIds);
    return desired.map(mapCashbackCategoryToDto);
  }

  private validateSaveInput(input: CashbackCategorySaveInput): void {
    if (!input || !Array.isArray(input.categories)) {
      throw accountErrors.invalidCashbackCategoryInput;
    }
    for (const item of input.categories) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.name !== "string" ||
        typeof item.rateBps !== "number" ||
        (item.id !== undefined && typeof item.id !== "string") ||
        (item.capPerMonth !== undefined &&
          item.capPerMonth !== null &&
          typeof item.capPerMonth !== "number") ||
        (item.isDefault !== undefined && typeof item.isDefault !== "boolean")
      ) {
        throw accountErrors.invalidCashbackCategoryInput;
      }
    }
  }

  private async getOwnCreditAccount(
    accountId: string,
    userId: string
  ): Promise<Account> {
    const account = await this.accountRepository.findById(
      new AccountId(accountId)
    );
    // Missing and foreign accounts share one response so ids cannot be probed.
    if (!account || !account.userId.equals(new UserId(userId))) {
      throw { code: 404, message: "Account not found" };
    }
    if (account.type !== AccountType.CREDIT) {
      throw accountErrors.nonCreditAccount;
    }
    return account;
  }

  private async getOwnCategory(
    accountId: string,
    categoryId: string
  ): Promise<CashbackCategory> {
    const category = await this.categoryRepository.findById(
      new CashbackCategoryId(categoryId)
    );
    if (
      !category ||
      !category.accountId.equals(new AccountId(accountId))
    ) {
      throw { code: 404, message: "Cashback category not found" };
    }
    return category;
  }
}
