import { formatError } from "@/modules/shared/base/errors";
import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import {
  Account,
  AccountType,
  CreditAccountData,
  DebitAccountData,
  LoanAccountData,
} from "../../domain/account";
import { accountErrors } from "../../domain/errors";
import { AccountRepository } from "../../domain/repositories";
import { AccountUserResolver } from "../contracts/user-resolver";
import {
  AccountEditInput,
  AccountBasicDto,
  AccountDetailedDto,
  AccountInput,
} from "../dto/dtos.types";
import { mapAccountToBasicDto, mapAccountToDetailedDto } from "../dto/mappers";

export class AccountService {
  constructor(
    private readonly accountRepository: AccountRepository,
    private readonly userResolver: AccountUserResolver
  ) {}

  async getAccounts(userId: string): Promise<AccountBasicDto[]> {
    const result = await this.accountRepository.findByUserId(
      new UserId(userId)
    );
    const user = await this.userResolver.resolveOne(new UserId(userId));
    return result.map((account) => mapAccountToBasicDto(account, user!));
  }

  async getAccount(
    id: string,
    userId: string
  ): Promise<AccountDetailedDto | undefined> {
    const account = await this.accountRepository.findById(new AccountId(id));
    // Callers must not be able to distinguish "missing" from "someone
    // else's" account, so both resolve to undefined.
    if (!account || !account.userId.equals(new UserId(userId))) {
      return undefined;
    }
    const user = await this.userResolver.resolveOne(account.userId);
    return mapAccountToDetailedDto(account, user!);
  }

  async createAccount(input: AccountInput): Promise<{ id: string }> {
    const userId = new UserId(input.userId);
    const account = await this.buildAccountFromInput(input, userId);
    await this.accountRepository.save(account);
    return { id: account.id.value };
  }

  private async getOwnAccount(id: string, userId: string): Promise<Account> {
    const account = await this.accountRepository.findById(new AccountId(id));
    // Missing and foreign accounts share one response so ids cannot be probed.
    if (!account || !account.userId.equals(new UserId(userId))) {
      throw { code: 404, message: "Account not found" };
    }
    return account;
  }

  async editAccount(
    id: string,
    input: AccountEditInput,
    userId: string
  ): Promise<void> {
    const current = await this.getOwnAccount(id, userId);
    // AccountInput describes account data only; id/isActive are carried
    // alongside it (id is passed to the factory, isActive to the constructor).
    const merged = {
      ...this.accountToInput(current),
      ...input,
      type: current.type,
      userId: current.userId.value,
    } as AccountInput;
    const isActive = input.isActive ?? current.isActive;
    const account = await this.buildAccountFromInput(
      merged,
      current.userId,
      current.id,
      isActive,
      current.createdAt
    );
    await this.accountRepository.save(account);
  }

  private async buildAccountFromInput(
    input: AccountInput,
    userId: UserId,
    id?: AccountId,
    isActive = input.isActive ?? true,
    createdAt?: DateTime
  ): Promise<Account> {
    switch (input.type) {
      case "cash":
        // one cash account per user
        const existing = id
          ? []
          : await this.accountRepository.findByType(
              userId,
              AccountType.CASH,
              { limit: 1 }
            );
        if (existing.length) {
          throw accountErrors.alreadyHadCashAccount;
        }
        return Account.cash(input.name, userId, id, isActive, createdAt);
      case "debit":
        return Account.debit(
          input.name,
          input.bankName,
          input.last4,
          userId,
          id,
          isActive,
          createdAt
        );
      case "credit":
        return Account.credit(
          input.name,
          input.bankName,
          input.last4,
          input.statementDay,
          input.gracePeriodInDays,
          input.expiration
            ? DateTime.fromJSDate(new Date(input.expiration))
            : DateTime.utc().plus({ years: 4 }),
          userId,
          input.limit,
          id,
          isActive,
          createdAt
        );
      case "loan":
        return Account.loan(
          input.name,
          input.bankName,
          DateTime.fromJSDate(new Date(input.loanStartDate)),
          DateTime.fromJSDate(new Date(input.loanEndDate)),
          input.originalAmount,
          userId,
          id,
          isActive,
          createdAt
        );
      default:
        // Unreachable for the AccountInput union, but guards untyped input
        // from the HTTP boundary.
        throw formatError(accountErrors.invalidAccountType, {
          accountType: (input as { type?: string }).type,
        });
    }
  }

  async deleteAccount(id: string, userId: string): Promise<void> {
    await this.getOwnAccount(id, userId);
    return this.accountRepository.delete(new AccountId(id));
  }

  private accountToInput(account: Account): AccountInput {
    switch (account.type) {
      case AccountType.CASH:
        return {
          type: "cash",
          name: account.name,
          userId: account.userId.value,
          isActive: account.isActive,
        };
      case AccountType.DEBIT: {
        const data = account.data as DebitAccountData;
        return {
          type: "debit",
          name: account.name,
          userId: account.userId.value,
          isActive: account.isActive,
          bankName: data.bankName,
          last4: data.last4,
        };
      }
      case AccountType.CREDIT: {
        const data = account.data as CreditAccountData;
        return {
          type: "credit",
          name: account.name,
          userId: account.userId.value,
          isActive: account.isActive,
          bankName: data.bankName,
          last4: data.last4,
          statementDay: data.statementDay,
          gracePeriodInDays: data.gracePeriodInDays,
          expiration: data.expiration.toJSDate(),
          limit: data.limit,
        };
      }
      case AccountType.LOAN: {
        const data = account.data as LoanAccountData;
        return {
          type: "loan",
          name: account.name,
          userId: account.userId.value,
          isActive: account.isActive,
          bankName: data.bankName,
          loanStartDate: data.loanStartDate.toJSDate(),
          loanEndDate: data.loanEndDate.toJSDate(),
          originalAmount: data.originalAmount,
        };
      }
    }
  }
}
