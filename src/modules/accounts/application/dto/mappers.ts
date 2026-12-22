import {
  Account,
  AccountType,
  CreditAccountData,
  DebitAccountData,
  LoanAccountData,
} from "../../domain/account";
import { CashbackCategory } from "../../domain/cashback-category";
import { AccountUserBasic } from "../contracts/user-resolver";
import {
  AccountBasicDto,
  AccountDetailedDto,
  CashbackCategoryDto,
} from "./dtos.types";

export function mapAccountToBasicDto(
  account: Account,
  user: AccountUserBasic
): AccountBasicDto {
  return {
    id: account.id.value,
    type: account.type,
    isActive: account.isActive,
    status: account.getStatus(),
    name: account.name,
    owner: {
      userId: user.id.value,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email.value,
    },
    displayName: account.getDisplayName(),
  };
}

export function mapAccountToDetailedDto(
  account: Account,
  user: AccountUserBasic
): AccountDetailedDto {
  const basic = mapAccountToBasicDto(account, user);
  switch (account.type) {
    case AccountType.CASH:
      return { ...basic, type: "cash" };
    case AccountType.DEBIT: {
      const data = account.data as DebitAccountData;
      return {
        ...basic,
        type: "debit",
        bankName: data.bankName,
        last4: data.last4,
      };
    }
    case AccountType.CREDIT: {
      const data = account.data as CreditAccountData;
      return {
        ...basic,
        type: "credit",
        bankName: data.bankName,
        last4: data.last4,
        statementDay: data.statementDay,
        gracePeriodInDays: data.gracePeriodInDays,
        expiration: data.expiration.toISODate()!,
        limit: data.limit,
      };
    }
    case AccountType.LOAN: {
      const data = account.data as LoanAccountData;
      return {
        ...basic,
        type: "loan",
        bankName: data.bankName,
        loanStartDate: data.loanStartDate.toISODate()!,
        loanEndDate: data.loanEndDate.toISODate()!,
        originalAmount: data.originalAmount,
      };
    }
  }
}

export function mapCashbackCategoryToDto(
  category: CashbackCategory
): CashbackCategoryDto {
  return {
    id: category.id.value,
    accountId: category.accountId.value,
    name: category.name,
    rateBps: category.rateBps,
    capPerMonth: category.capPerMonth,
    isDefault: category.isDefault,
  };
}
