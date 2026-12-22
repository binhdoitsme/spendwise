import { ApplicationError } from "@/modules/shared/base/errors";

export const reportErrors = {
  accountIdNotProvided: {
    code: "REPORT-000",
    message: "Account IDs or Journal ID must be provided",
  } as ApplicationError,
  notCreditAccount: {
    code: "REPORT-001",
    message: "Cashback tracking is only available for credit accounts",
  } as ApplicationError,
  invalidMonth: {
    code: "REPORT-002",
    message: "Month must be in yyyy-MM format",
  } as ApplicationError,
} as const;
