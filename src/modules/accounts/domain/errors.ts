import { ApplicationError } from "@/modules/shared/base/errors";

export const cashbackErrors = {
  nonCreditAccount: {
    code: "ACC-004",
    message: "Cashback categories are only available for credit accounts",
  } as ApplicationError,
  invalidCashbackCategoryName: {
    code: "ACC-005",
    message: "Cashback category name is required",
  } as ApplicationError,
  invalidCashbackRate: {
    code: "ACC-006",
    message: "Cashback rate must be an integer between 0 and 10000 basis points",
  } as ApplicationError,
  invalidCashbackCap: {
    code: "ACC-007",
    message: "Cashback cap must be zero or greater",
  } as ApplicationError,
  multipleDefaultCashbackCategories: {
    code: "ACC-008",
    message: "Only one cashback category can be marked as the default",
  } as ApplicationError,
  duplicateCashbackCategoryId: {
    code: "ACC-009",
    message: "Duplicate cashback category id",
  } as ApplicationError,
  invalidCashbackCategoryInput: {
    code: "ACC-010",
    message: "Cashback category list is invalid",
  } as ApplicationError,
} as const;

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
  ...cashbackErrors,
} as const;
