import { MoneyAmount } from "@/modules/shared/presentation/currencies";

export interface AccountSummaryQueryInput {
  journalId?: string;
  accountId?: string;
  accountTypes?: ("cash" | "debit" | "credit" | "loan")[];
  dimension?: "month" | "statement";
  period?: {
    start: string;
    end: string;
  };
}

export interface JournalSummaryQueryInput {
  journalId: string;
  month: string;
}

export interface PaymentDue {
  account: { id: string; displayName: string; type: string };
  statementPeriod: {
    start: string; // ISO format
    end: string; // ISO format
  };
  statementMonth: string; // yyyyMM format
  dueDate: string; // ISO format
  dueAmount: MoneyAmount;
  isPaidOff: boolean;
}

export interface MonthlySpend {
  account: { displayName: string; type: string };
  month: string; // e.g., "2025-05" (YYYY-MM format)
  /** Statement window (ISO dates) the spend belongs to. */
  period: { start: string; end: string };
  spentAmount: MoneyAmount;
  creditLimit?: MoneyAmount;
}

export interface AccountSummaryDto {
  upcomingDues: PaymentDue[];
  monthlySpends: MonthlySpend[];
}

export interface AccountSpentDto {
  id: string;
  name: string;
  value: number;
}

export interface JournalSummaryDto {
  month: string;
  totalSpent: number;
  spentChange: number;
  spendingTags: { name: string; amount: number }[];
  accounts: AccountSpentDto[];
  currency: string;
}

export interface CashbackMonthQueryInput {
  accountId: string;
  month?: string; // yyyy-MM format, defaults to the current UTC month
}

export interface CashbackCategoryDto {
  id: string;
  name: string;
  rateBps: number;
  capPerMonth?: number;
  isDefault: boolean;
}

export interface CashbackCategoryTotalDto {
  categoryId: string;
  earned: number;
  capped: boolean;
}

export interface CashbackTransactionDto {
  id: string;
  title: string;
  date: string; // ISO date
  amount: number;
  type: string;
  cashbackAmount: number;
  categoryId?: string;
  rateBps?: number;
  fromDefault: boolean;
  capped: boolean;
}

export interface CashbackCurrencySummaryDto {
  currency: string;
  spent: number;
  cashback: number;
  effective: number;
  perCategory: CashbackCategoryTotalDto[];
  transactions: CashbackTransactionDto[];
}

export interface CashbackMonthSummaryDto {
  month: string;
  categories: CashbackCategoryDto[];
  currencies: CashbackCurrencySummaryDto[];
}
