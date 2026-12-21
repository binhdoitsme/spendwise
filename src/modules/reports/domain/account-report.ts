import { AccountId } from "@/modules/shared/domain/identifiers";
import { MoneyAmount } from "@/modules/shared/presentation/currencies";
import { DateTime, Interval } from "luxon";

export interface MonthlyAccountReportSpecs {
  accountIds?: AccountId[];
  accountTypes?: ("credit" | "loan" | "debit" | "cash")[];
  period?: Interval;
}

export class MonthlyAccountReport {
  constructor(
    readonly accountId: AccountId,
    readonly amount: MoneyAmount,
    readonly period: Interval,
    readonly repaymentStatus: boolean,
    readonly dueDate?: DateTime,
    readonly limit?: MoneyAmount
  ) {}
}
