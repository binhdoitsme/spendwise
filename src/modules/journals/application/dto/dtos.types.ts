import { TransactionStatus, TransactionType } from "../../domain/transactions";

export interface JournalCreateDto {
  ownerId: string;
  ownerEmail: string;
  title: string;
  currency: string;
}

export interface JournalBasicDto {
  id: string;
  ownerId: string;
  ownerEmail: string;
  title: string;
  currency: string;
  isArchived: boolean;
  createdAt: string;
}

export interface JournalBasicWithTransactionsDto extends JournalBasicDto {
  transactions: TransactionDetailedDto[];
}

export interface JournalCashbackCategoryDto {
  id: string;
  name: string;
  rateBps: number;
  isDefault: boolean;
}

export interface JournalAccountBasicDto {
  accountId: string;
  ownerId: string;
  displayName: string;
  type: string;
  isActive: boolean;
  status: "active" | "inactive" | "expired";
  owner: {
    userId: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  cashbackCategories: JournalCashbackCategoryDto[];
}

export interface TransactionDetailedDto {
  id: string;
  title: string;
  amount: number;
  accountId: string;
  date: string;
  paidBy: string;
  type: `${TransactionType}`;
  status: `${TransactionStatus}`;
  notes?: string;
  tags: string[];
  categoryId?: string;
  cashbackCategoryId?: string;
}

export interface AccountTransactionDto extends TransactionDetailedDto {
  currency: string;
}

export interface AccountMonthlySpendingDto {
  accountId: string;
  amount: number;
  currency: string;
}

export interface RepaymentDto {
  id: string;
  accountId: string;
  currency: string;
  amount: number;
  date: string;
  statementPeriodStart: string;
  statementPeriodEnd: string;
}

export interface JournalUserBasicDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
}

export interface CollaboratorBasicDto {
  user: JournalUserBasicDto;
  permission: string;
}

export interface TagDto {
  id: string;
  name: string;
}

export interface JournalDetailedDto {
  id: string;
  ownerId: string;
  ownerEmail: string;
  ownerFirstName: string;
  ownerLastName: string;
  title: string;
  currency: string;
  isArchived: boolean;
  createdAt: string;
  tags: TagDto[];
  accounts: JournalAccountBasicDto[];
  collaborators: CollaboratorBasicDto[];
  transactions: TransactionDetailedDto[];
  repayments: RepaymentDto[];
}

export interface JournalEditDto {
  title?: string;
  currency?: string;
}

export interface TransactionEditDto {
  journalId?: string;
  title?: string;
  amount?: number;
  date?: string;
  account?: string;
  type?: string;
  paidBy?: string;
  tags?: string[];
  notes?: string;
  categoryId?: string;
  cashbackCategoryId?: string;
}

export interface TransactionCreateDto {
  journalId: string;
  title: string;
  amount: number;
  date: string;
  account: string;
  type: string;
  paidBy: string;
  tags?: string[];
  notes?: string;
  categoryId?: string;
  cashbackCategoryId?: string;
}

export interface RepaymentPayload {
  journalId: string;
  accountId: string;
  statementMonth: string;
  paymentDate: string;
}

export {
  mapJournalToJournalBasicDto,
  mapJournalToJournalBasicWithTransactionsDto,
  mapRichJournalToJournalDetailedDto
} from "./mappers";
