import { ResponseWithData } from "@/app/api/api-responses";
import { LinkJournalAccountRequest } from "@/app/api/journals/[id]/accounts/route";
import { ApiClientWrapper } from "@/lib/api-client";
import { ListingOptions } from "@/modules/shared/domain/specs";
import {
  JournalBasicDto,
  JournalDetailedDto,
  RepaymentPayload,
  TransactionCreateDto,
  TransactionDetailedDto,
} from "../../application/dto/dtos.types";
import { JournalTransactionSpecsInput } from "../../application/services/journal.service";
import { JournalFormSchema } from "../components/forms";

export class JournalApi extends ApiClientWrapper {
  async createTransaction(
    journalId: string,
    tx: Omit<TransactionCreateDto, "journalId">
  ) {
    const resp = await this.client.request<
      ResponseWithData<{ transaction: TransactionDetailedDto }>
    >({
      method: "POST",
      url: `/api/journals/${journalId}/transactions`,
      data: tx,
    });
    return resp.data.data;
  }

  async createJournal(data: JournalFormSchema) {
    const resp = await this.client.request<ResponseWithData<JournalBasicDto>>({
      method: "POST",
      url: `/api/journals`,
      data,
    });
    return resp.data;
  }

  async getJournalById(
    journalId: string,
    etag?: string
  ): Promise<
    { notModified: true } | { journal: JournalDetailedDto; etag: string }
  > {
    const resp = await this.client.request<
      ResponseWithData<JournalDetailedDto>
    >({
      method: "GET",
      url: `/api/journals/${journalId}`,
      headers: etag ? { "If-None-Match": etag } : undefined,
      validateStatus: (status) => status === 200 || status === 304,
    });
    if (resp.status === 304) {
      return { notModified: true };
    }
    return { journal: resp.data.data, etag: resp.headers["etag"] };
  }

  async editJournal(
    journalId: string,
    data: { title?: string; currency?: string }
  ) {
    const resp = await this.client.request({
      method: "PATCH",
      url: `/api/journals/${journalId}`,
      data,
    });
    return resp.data;
  }

  async linkAccount(journalId: string, data: LinkJournalAccountRequest) {
    const resp = await this.client.request({
      method: "POST",
      url: `/api/journals/${journalId}/accounts`,
      data,
    });
    console.log({ resp });
  }

  async unlinkAccount(journalId: string, accountId: string) {
    const resp = await this.client.request({
      method: "DELETE",
      url: `/api/journals/${journalId}/accounts`,
      data: { accountId },
    });
    console.log({ resp });
  }

  async addTags(journalId: string, tags: string[]) {
    const resp = await this.client.request({
      method: "POST",
      url: `/api/journals/${journalId}/tags`,
      data: { tags },
    });
    console.log({ resp });
  }

  async inviteCollaborator({
    journalId,
    email,
    permission,
  }: {
    journalId: string;
    email: string;
    permission: string;
  }) {
    const resp = await this.client.request({
      method: "POST",
      url: `/api/journals/${journalId}/collaborators`,
      data: { email, permission },
    });
    console.log({ resp });
  }

  async removeCollaborator({
    journalId,
    userId,
  }: {
    journalId: string;
    userId: string;
  }) {
    const resp = await this.client.request({
      method: "DELETE",
      url: `/api/journals/${journalId}/collaborators`,
      data: { userId },
    });
    console.log({ resp });
  }

  async listTransactions(
    journalId: string,
    specs: JournalTransactionSpecsInput,
    options?: ListingOptions
  ) {
    const resp = await this.client.request<
      ResponseWithData<{ result: TransactionDetailedDto[] }>
    >({
      method: "POST",
      url: `/api/journals/${journalId}/transactions/list`,
      data: { specs, options },
    });
    return resp.data.data.result;
  }

  async editTransaction(
    journalId: string,
    transactionId: string,
    data: Omit<TransactionCreateDto, "journalId">
  ) {
    const resp = await this.client.request({
      method: "PATCH",
      url: `/api/journals/${journalId}/transactions/${transactionId}`,
      data,
    });
    console.log({ resp });
  }
  async deleteTransaction(journalId: string, transactionId: string) {
    const resp = await this.client.request({
      method: "DELETE",
      url: `/api/journals/${journalId}/transactions/${transactionId}`,
    });
    console.log({ resp });
  }

  async createRepayment(payload: RepaymentPayload): Promise<string> {
    const resp = await this.client.post<ResponseWithData<{ id: string }>>(
      `/api/journals/${payload.journalId}/repayments`,
      payload
    );
    return resp.data.data.id;
  }
}
