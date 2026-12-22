import { Journal } from "@/modules/journals/domain/journal";
import { RichJournal } from "@/modules/journals/domain/rich-journal";
import { Transaction } from "@/modules/journals/domain/transactions";
import {
  AccountBasic,
  JournalCashbackCategory,
} from "../contracts/account-resolver";
import { JournalUserBasic } from "../contracts/user-resolver";
import {
  JournalBasicDto,
  JournalBasicWithTransactionsDto,
  JournalDetailedDto,
  JournalUserBasicDto,
  RepaymentDto,
  TransactionDetailedDto,
} from "./dtos.types";

function byString<T>(get: (item: T) => string) {
  return (a: T, b: T) => {
    const left = get(a);
    const right = get(b);
    return left < right ? -1 : left > right ? 1 : 0;
  };
}

function mapUserBasicToDto(user: JournalUserBasic): JournalUserBasicDto {
  return {
    id: user.id.value,
    email: user.email.value,
    firstName: user.firstName,
    lastName: user.lastName,
    avatarUrl: user.avatar?.url,
  };
}

export function mapRichJournalToJournalDetailedDto(
  richJournal: RichJournal,
  users: JournalUserBasic[],
  accounts: AccountBasic[],
  cashbackCategories: Record<string, JournalCashbackCategory[]> = {}
): JournalDetailedDto {
  const { journal, transactions } = richJournal;
  const usersById = users.reduce<Record<string, JournalUserBasic>>(
    (prev, user) => ({
      ...prev,
      [user.id.value]: user,
    }),
    {}
  );
  const accountsById = accounts.reduce<Record<string, AccountBasic>>(
    (prev, account) => ({
      ...prev,
      [account.id.value]: account,
    }),
    {}
  );

  const dto: JournalDetailedDto = {
    id: journal.id.value,
    ownerId: journal.ownerId.value,
    ownerEmail: journal.ownerEmail.toString(),
    ownerFirstName:
      users.find((user) => user.email.equals(journal.ownerEmail))?.firstName ??
      "",
    ownerLastName:
      users.find((user) => user.email.equals(journal.ownerEmail))?.lastName ??
      "",
    title: journal.title,
    currency: journal.currency,
    isArchived: journal.isArchived,
    createdAt: journal.createdAt.toISODate()!,
    tags: Array.from(journal.tags.values()).map((tag) => ({
      id: tag.id,
      name: tag.name,
    })),
    // journal_accounts has no FK to accounts, so a link can survive the
    // account's deletion; skip unresolvable links instead of crashing.
    accounts: Array.from(journal.accounts.values()).flatMap((account) => {
      const resolvedAccount = accountsById[account.accountId.value];
      const owner = usersById[account.ownerId.value];
      if (!resolvedAccount || !owner) {
        return [];
      }
      return [
        {
          accountId: account.accountId.value,
          ownerId: account.ownerId.value,
          displayName: resolvedAccount.displayName,
          type: resolvedAccount.type,
          isActive: resolvedAccount.isActive,
          status: resolvedAccount.status,
          owner: {
            userId: owner.id.value,
            email: owner.email.value,
            firstName: owner.firstName,
            lastName: owner.lastName,
          },
          cashbackCategories: (
            cashbackCategories[account.accountId.value] ?? []
          ).map((category) => ({
            id: category.id.value,
            name: category.name,
            rateBps: category.rateBps,
            isDefault: category.isDefault,
          })),
        },
      ];
    }),
    collaborators: Array.from(journal.collaborators.values()).map(
      (collaborator) => ({
        user: mapUserBasicToDto(usersById[collaborator.userId.value]),
        permission: collaborator.permission,
      })
    ),
    transactions: transactions.map((transaction) => ({
      id: transaction.id.value,
      title: transaction.title,
      amount: transaction.amount,
      date: transaction.date.toISODate()!,
      type: transaction.type,
      status: transaction.status,
      notes: transaction.notes,
      accountId: transaction.account.value,
      paidBy: transaction.paidBy.value,
      tags: transaction.tags,
      categoryId: transaction.categoryId?.value,
      cashbackCategoryId: transaction.cashbackCategoryId?.value,
    })),
    repayments: journal.repayments.map(
      (repayment): RepaymentDto => ({
        id: repayment.id.value,
        accountId: repayment.accountId.value,
        currency: repayment.amount.currency,
        amount: repayment.amount.amount,
        date: repayment.date.toISODate()!,
        statementPeriodStart: repayment.statementPeriod.start!.toISODate()!,
        statementPeriodEnd: repayment.statementPeriod.end!.toISODate()!,
      })
    ),
  };

  dto.tags.sort(byString((tag) => tag.id));
  dto.accounts.sort(byString((account) => account.accountId));
  dto.collaborators.sort(byString((collaborator) => collaborator.user.id));
  dto.transactions.sort(byString((transaction) => transaction.id));
  dto.repayments.sort(byString((repayment) => repayment.id));

  return dto;
}

export function mapJournalToJournalBasicDto(journal: Journal): JournalBasicDto {
  return {
    id: journal.id.value,
    ownerId: journal.ownerId.value,
    ownerEmail: journal.ownerEmail.toString(),
    title: journal.title,
    isArchived: journal.isArchived,
    createdAt: journal.createdAt.toISODate()!,
    currency: journal.currency,
  };
}

export function mapTransactionToDetailedDto(
  transaction: Transaction
): TransactionDetailedDto {
  return {
    id: transaction.id.value,
    title: transaction.title,
    amount: transaction.amount,
    date: transaction.date.toISODate()!,
    type: transaction.type,
    accountId: transaction.account.value,
    paidBy: transaction.paidBy.value,
    status: transaction.status,
    tags: transaction.tags,
    notes: transaction.notes,
    categoryId: transaction.categoryId?.value,
    cashbackCategoryId: transaction.cashbackCategoryId?.value,
  };
}

export function mapJournalToJournalBasicWithTransactionsDto(
  journal: Journal,
  transactions: Transaction[]
): JournalBasicWithTransactionsDto {
  return {
    ...mapJournalToJournalBasicDto(journal),
    transactions: transactions.map(mapTransactionToDetailedDto),
  };
}
