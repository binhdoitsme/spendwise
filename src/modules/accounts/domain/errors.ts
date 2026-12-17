import { ApplicationError } from "@/modules/shared/base/errors";

export const accountErrors = {
  alreadyHadCashAccount: {
    code: "ACC-001",
    message: "One user cannot have multiple cash account",
  } as ApplicationError,
  invalidAccountType: {
    code: "ACC-002",
    message: "Invalid account type: {accountType}",
  } as ApplicationError,
  accountInUse: {
    code: "ACC-003",
    message:
      "This account is still used by {journalCount} journal(s) or has transactions. Unlink it first.",
  } as ApplicationError,
} as const;
