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
    await this.getOwnCreditAccount(accountId, userId);
    const category = CashbackCategory.create({
      accountId: new AccountId(accountId),
      name: input.name,
      rateBps: input.rateBps,
      capPerMonth: input.capPerMonth,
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
