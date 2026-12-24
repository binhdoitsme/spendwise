import { AccountStatus } from "../../domain/account";

export type BaseAccountInput = {
  name: string;
  type: string;
  userId: string;
  isActive?: boolean;
};

export type CashAccountInput = BaseAccountInput & {
  type: "cash";
};

export type DebitAccountInput = BaseAccountInput & {
  type: "debit";
  bankName: string;
  last4: string;
};

export type CreditAccountInput = BaseAccountInput & {
  type: "credit";
  bankName: string;
  last4: string;
  statementDay: number;
  gracePeriodInDays: number;
  expiration?: Date | string;
  limit?: number;
  remainingLimit?: number;
};

export type LoanAccountInput = BaseAccountInput & {
  type: "loan";
  bankName: string;
  loanStartDate: Date | string; // ISO format
  loanEndDate: Date | string;
  originalAmount: number;
};

export type AccountInput =
  | CashAccountInput
  | DebitAccountInput
  | CreditAccountInput
  | LoanAccountInput;

export type AccountEditInput = Partial<AccountInput> & {
  id?: string;
  isActive?: boolean;
};

export interface AccountBasicDto {
  id: string;
  type: "cash" | "debit" | "credit" | "loan";
  isActive: boolean;
  status: AccountStatus;
  name: string;
  displayName: string;
  owner: {
    userId: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

export type AccountDetailedDto =
  | AccountBasicDto &
      (
        | {
            type: "cash";
          }
        | {
            type: "debit";
            bankName: string;
            last4: string;
          }
        | {
            type: "credit";
            bankName: string;
            last4: string;
            statementDay: number;
            gracePeriodInDays: number;
            expiration: string;
            limit?: number;
            remainingLimit?: number;
          }
        | {
            type: "loan";
            bankName: string;
            loanStartDate: string;
            loanEndDate: string;
            originalAmount: number;
          }
      );

export interface AccountListResponse {
  data: AccountDetailedDto[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
  };
}

export interface CashbackCategoryDto {
  id: string;
  accountId: string;
  name: string;
  rateBps: number;
  capPerMonth?: number;
  isDefault: boolean;
}

export interface CashbackCategoryCreateInput {
  name: string;
  rateBps: number;
  capPerMonth?: number;
}

export interface CashbackCategoryEditInput {
  name?: string;
  rateBps?: number;
  capPerMonth?: number | null;
  isDefault?: boolean;
}

export interface CashbackCategorySaveItemInput {
  id?: string;
  name: string;
  rateBps: number;
  capPerMonth?: number | null;
  isDefault?: boolean;
}

export interface CashbackCategorySaveInput {
  categories: CashbackCategorySaveItemInput[];
}
