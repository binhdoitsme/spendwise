import { ResponseWithData } from "@/app/api/api-responses";
import { ApiClientWrapper } from "@/lib/api-client";
import {
  AccountBasicDto,
  AccountDetailedDto,
  AccountEditInput,
  AccountInput,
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
}
