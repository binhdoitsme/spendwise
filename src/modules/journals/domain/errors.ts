import { ApplicationError } from "@/modules/shared/base/errors";

export const journalErrors = {
  archivedJournal: {
    code: "TX-001",
    message: "Cannot add transactions to an archived journal",
  } as ApplicationError,
  journalNotAccessible: {
    code: "TX-002",
    message: `Cannot add transaction because this journal is not shared with user {user}`,
  } as ApplicationError,
  insufficientPaidOffTransaction: {
    code: "TX-003",
    message:
      "Payoff transaction amount must be greater than or equal to the sum of related transactions.",
  } as ApplicationError,
  accountAlreadyLinked: {
    code: "TX-004",
    message: "Account is already linked to this journal",
  } as ApplicationError,
  accountNotLinked: {
    code: "TX-005",
    message: "Account is not yet linked to this journal",
  } as ApplicationError,
  accountAlreadyInUse: {
    code: "TX-006",
    message: "Account is already in use in some transactions or repayments",
  } as ApplicationError,
  accountNotFound: {
    code: "TX-007",
    message: "Account is not found",
  },
  accountNotOwned: {
    code: "TX-008",
    message: "You can only link your own accounts",
  },
  cashbackAccountNotCredit: {
    code: "TX-009",
    message: "Cashback categories are only available for credit accounts",
  } as ApplicationError,
  cashbackCategoryNotFound: {
    code: "TX-010",
    message: "Cashback category does not belong to the selected account",
  } as ApplicationError,
} as const;
