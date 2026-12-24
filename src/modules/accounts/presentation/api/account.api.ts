import { ResponseWithData } from "@/app/api/api-responses";
import { ApiClientWrapper } from "@/lib/api-client";
import {
  AccountBasicDto,
  AccountDetailedDto,
  AccountEditInput,
  AccountInput,
  CashbackCategoryCreateInput,
  CashbackCategoryDto,
  CashbackCategoryEditInput,
  CashbackCategorySaveItemInput,
} from "../../application/dto/dtos.types";

export class AccountApi extends ApiClientWrapper {
  async createAccount(data: Omit<AccountInput, "userId">) {
    const response = await this.client.post<
      ResponseWithData<{ accountId: string }>
    >("/api/accounts", data);
    return response.data.data;
  }

  async deleteAccount(accountId: string) {
    await this.client.delete(`/api/accounts/${accountId}`);
  }

  async getAccount(accountId: string) {
    const response = await this.client.get<
      ResponseWithData<{ account: AccountDetailedDto }>
    >(`/api/accounts/${accountId}`);
    return response.data.data.account;
  }

  async editAccount(accountId: string, data: AccountEditInput) {
    await this.client.patch(`/api/accounts/${accountId}`, data);
  }

  async listAccounts() {
    const response = await this.client.get<
      ResponseWithData<{ accounts: AccountBasicDto[] }>
    >("/api/accounts");
    return response.data.data.accounts;
  }

  async listCashbackCategories(accountId: string) {
    const response = await this.client.get<
      ResponseWithData<{ categories: CashbackCategoryDto[] }>
    >(`/api/accounts/${accountId}/cashback-categories`);
    return response.data.data.categories;
  }

  async createCashbackCategory(
    accountId: string,
    data: CashbackCategoryCreateInput
  ) {
    const response = await this.client.post<
      ResponseWithData<{ categoryId: string }>
    >(`/api/accounts/${accountId}/cashback-categories`, data);
    return response.data.data;
  }

  async editCashbackCategory(
    accountId: string,
    categoryId: string,
    data: CashbackCategoryEditInput
  ) {
    await this.client.patch(
      `/api/accounts/${accountId}/cashback-categories/${categoryId}`,
      data
    );
  }

  async deleteCashbackCategory(accountId: string, categoryId: string) {
    await this.client.delete(
      `/api/accounts/${accountId}/cashback-categories/${categoryId}`
    );
  }

  async saveCashbackCategories(
    accountId: string,
    categories: CashbackCategorySaveItemInput[]
  ) {
    const response = await this.client.put<
      ResponseWithData<{ categories: CashbackCategoryDto[] }>
    >(`/api/accounts/${accountId}/cashback-categories`, { categories });
    return response.data.data.categories;
  }
}
