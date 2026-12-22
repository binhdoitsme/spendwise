import {
  AccountId,
  CashbackCategoryId,
  SpendingCategoryId,
  UserId,
} from "@/modules/shared/domain/identifiers";
import { ListingOptions } from "@/modules/shared/domain/specs";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime, Interval } from "luxon";
import { JournalCollaboratorPermission } from "../../domain/collaborator";
import { journalErrors } from "../../domain/errors";
import { TransactionFactory } from "../../domain/factories";
import { Journal, JournalId } from "../../domain/journal";
import { RepaymentService } from "../../domain/repayments";
import {
  JournalRepository,
  TransactionRepository,
} from "../../domain/repositories";
import { TransactionId, TransactionType } from "../../domain/transactions";
import {
  AccountBasic,
  JournalAccountResolver,
} from "../contracts/account-resolver";
import { JournalUserResolver } from "../contracts/user-resolver";
import {
  AccountMonthlySpendingDto,
  AccountTransactionDto,
  JournalCreateDto,
  JournalEditDto,
  RepaymentPayload,
  TransactionCreateDto,
  TransactionEditDto,
} from "../dto/dtos.types";
import {
  mapJournalToJournalBasicDto,
  mapRichJournalToJournalDetailedDto,
  mapTransactionToDetailedDto,
} from "../dto/mappers";

export interface JournalTransactionSpecsInput {
  query?: string;
  creditOnly?: boolean;
  dateRange?: {
    start: string;
    end: string;
  };
}

export class JournalServices {
  constructor(
    private readonly journalRepository: JournalRepository,
    private readonly transactionRepository: TransactionRepository,
    private readonly userResolver: JournalUserResolver,
    private readonly accountResolver: JournalAccountResolver
  ) {}

  private get journalNotFound() {
    return { code: 404, message: "Journal not found" };
  }

  private async getAccessibleJournal(
    id: string,
    userId?: string,
    options: { write?: boolean } = {}
  ): Promise<Journal> {
    const journal = await this.journalRepository.findById(new JournalId(id));
    if (!journal) {
      throw this.journalNotFound;
    }
    if (!userId) {
      return journal;
    }
    const collaborator = journal.collaborators.get(userId);
    if (!collaborator) {
      throw this.journalNotFound;
    }
    if (options.write && collaborator.permission === "read") {
      throw {
        code: 403,
        message: "You do not have write access to this journal",
      };
    }
    return journal;
  }

  /**
   * Guard-only entry point for other contexts that need to authorize an
   * action on a journal before doing their own work.
   */
  async ensureJournalAccess(
    id: string,
    userId: string,
    options: { write?: boolean } = {}
  ): Promise<void> {
    await this.getAccessibleJournal(id, userId, options);
  }

  async listJournals(userId: string) {
    const journals = await this.journalRepository.findByUser(
      new UserId(userId)
    );
    return journals.map(mapJournalToJournalBasicDto);
  }

  async getJournalById(
    id: string,
    userId?: string,
    transactionOptions: ListingOptions = {
      orderBy: "date",
      orderDesc: true,
    }
  ) {
    await this.getAccessibleJournal(id, userId);
    const journalId = new JournalId(id);
    const journal = await this.journalRepository.findByIdWithTransactions(
      journalId,
      transactionOptions
    );
    if (!journal) {
      throw this.journalNotFound;
    }
    const collaborators = await this.userResolver.resolveMany(
      new Set(
        Array.from(journal.journal.collaborators.keys()).map(
          (id) => new UserId(id)
        )
      )
    );
    const accountIds = Array.from(journal.journal.accounts.keys()).map(
      (accountId) => new AccountId(accountId)
    );
    const accounts = await this.accountResolver.resolveMany(accountIds);
    const cashbackCategories =
      await this.accountResolver.resolveCashbackCategories(accountIds);
    return mapRichJournalToJournalDetailedDto(
      journal,
      collaborators,
      accounts,
      cashbackCategories
    );
  }

  async getTransactionsByJournalId(
    id: string,
    specs: JournalTransactionSpecsInput,
    options: ListingOptions = {
      orderBy: "date",
      orderDesc: true,
    },
    userId?: string
  ) {
    const journalId = new JournalId(id);
    const journal = await this.getAccessibleJournal(id, userId);
    const accounts = await this.accountResolver.resolveMany(
      [...journal.accounts.keys()].map((id) => new AccountId(id))
    );
    const accountIds = accounts
      .filter((account) => account.type === "credit")
      .map((account) => account.id.value);
    const searchSpecs = {
      accountIds: specs.creditOnly
        ? accountIds.map((id) => new AccountId(id))
        : undefined,
      dateRange: specs.dateRange
        ? {
            start: DateTime.fromISO(specs.dateRange.start, { zone: "utc" }),
            end: DateTime.fromISO(specs.dateRange.end, { zone: "utc" }),
          }
        : undefined,
      query: specs.query,
    };
    const transactions = await this.transactionRepository.findBy(
      journalId,
      searchSpecs,
      options
    );
    if (!transactions) {
      throw this.journalNotFound;
    }
    return transactions.map(mapTransactionToDetailedDto);
  }

  async getTransactionsByAccount(
    userId: string,
    accountId: string
  ): Promise<AccountTransactionDto[]> {
    const journals = await this.journalRepository.findByUser(
      new UserId(userId)
    );
    const cardId = new AccountId(accountId);
    const linked = journals.filter((journal) => journal.hasAccount(cardId));
    const grouped = await Promise.all(
      linked.map(async (journal) =>
        (
          await this.transactionRepository.findBy(
            journal.id,
            { accountIds: [cardId] },
            { orderBy: "date", orderDesc: true }
          )
        ).map((transaction) => ({
          ...mapTransactionToDetailedDto(transaction),
          currency: journal.currency,
        }))
      )
    );
    return grouped
      .flat()
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }

  async getMonthlySpendingByAccount(
    userId: string,
    month: DateTime = DateTime.utc().startOf("month")
  ): Promise<AccountMonthlySpendingDto[]> {
    const journals = await this.journalRepository.findByUser(
      new UserId(userId)
    );
    const accountIds = new Set(
      journals.flatMap((journal) => Array.from(journal.accounts.keys()))
    );
    const start = month.startOf("month");
    const end = start.plus({ months: 1 });
    const perAccount = new Map<string, { amount: number; currency: string }>();
    await Promise.all(
      journals.map(async (journal) => {
        const transactions = await this.transactionRepository.findBy(
          journal.id,
          { dateRange: { start, end } },
          { orderBy: "date", orderDesc: true }
        );
        for (const transaction of transactions) {
          const key = transaction.account.value;
          if (!accountIds.has(key)) continue;
          const current = perAccount.get(key) ?? {
            amount: 0,
            currency: journal.currency,
          };
          current.amount += transaction.amount;
          perAccount.set(key, current);
        }
      })
    );
    return Array.from(perAccount.entries()).map(([accountId, spending]) => ({
      accountId,
      ...spending,
    }));
  }

  private async getOwnJournal(id: string, userId: string) {
    const journal = await this.getAccessibleJournal(id, userId);
    if (journal.ownerId.value !== userId) {
      throw { code: 403, message: "You are not the owner of this journal" };
    }
    return journal;
  }

  async createJournal(data: JournalCreateDto) {
    const journal = Journal.create({
      ownerId: new UserId(data.ownerId),
      ownerEmail: Email.from(data.ownerEmail),
      title: data.title,
      currency: data.currency, // Added currency field
    });
    await this.journalRepository.save(journal);
    return mapJournalToJournalBasicDto(journal);
  }

  async editJournal(id: string, data: JournalEditDto, userId?: string) {
    const journal = await this.getAccessibleJournal(id, userId, {
      write: true,
    });
    const detailedJournal =
      await this.journalRepository.findByIdWithTransactions(new JournalId(id), {
        limit: 1,
      });
    if (data.title) journal.title = data.title;
    if (data.currency && !detailedJournal?.transactions?.length) {
      journal.currency = data.currency; // Added currency field
    }
    await this.journalRepository.save(journal);
    return mapJournalToJournalBasicDto(journal);
  }

  async deleteJournal(id: string, userId: string) {
    const journal = await this.getOwnJournal(id, userId);
    await this.journalRepository.delete(journal.id);
  }

  async archiveJournal(id: string, userId?: string) {
    const journal = await this.getAccessibleJournal(id, userId, {
      write: true,
    });
    journal.archive();
    await this.journalRepository.save(journal);
  }

  async unarchiveJournal(id: string, userId?: string) {
    const journal = await this.getAccessibleJournal(id, userId, {
      write: true,
    });
    journal.unarchive();
    await this.journalRepository.save(journal);
  }

  async linkAccount(
    {
      id,
      accountId,
      ownerId,
    }: {
      id: string;
      accountId: string;
      ownerId: string;
    },
    userId?: string
  ) {
    const journal = await this.getAccessibleJournal(id, userId, {
      write: true,
    });
    const account = await this.accountResolver.resolveOne(
      new AccountId(accountId)
    );
    if (!account) {
      throw journalErrors.accountNotFound;
    }
    if (account.userId.value !== ownerId) {
      throw journalErrors.accountNotOwned;
    }
    journal.linkAccount(new AccountId(accountId), new UserId(ownerId));
    await this.journalRepository.save(journal);
  }

  async unlinkAccount(id: string, accountId: string, userId?: string) {
    const journal = await this.getAccessibleJournal(id, userId, {
      write: true,
    });
    const richJournal = await this.journalRepository.findByIdWithTransactions(
      new JournalId(id)
    );
    if (!richJournal) {
      throw this.journalNotFound;
    }
    if (
      richJournal.transactions.some((t) => t.account.value === accountId) ||
      journal.repayments.some((r) => r.accountId.value === accountId)
    ) {
      throw journalErrors.accountAlreadyInUse;
    }
    journal.unlinkAccount(new AccountId(accountId));
    await this.journalRepository.save(journal);
  }

  async inviteCollaborator({
    journalId,
    userId,
    email,
    permission,
  }: {
    journalId: string;
    userId: string;
    email: string;
    permission: string;
  }) {
    const journal = await this.getOwnJournal(journalId, userId);
    const invitedUser = await this.userResolver.resolveOneByEmail(
      Email.from(email)
    );
    if (!invitedUser) {
      throw { code: 404, message: "User not found" };
    }
    if (journal.hasCollaborator(invitedUser.id)) {
      throw { code: 409, message: "User already invited" };
    }
    journal.addCollaborator(
      invitedUser.id,
      permission as JournalCollaboratorPermission
    );
    await this.journalRepository.save(journal);
  }

  async createTransaction(
    journalId: string,
    data: TransactionCreateDto,
    userId?: string
  ) {
    const journal = await this.getAccessibleJournal(journalId, userId, {
      write: true,
    });
    const account = await this.ensureAccountCanBeSelected(data.account);
    const cashbackCategoryId = data.cashbackCategoryId
      ? await this.validateCashbackCategory(account, data.cashbackCategoryId)
      : undefined;
    const transaction = TransactionFactory.createTransaction(journal, {
      title: data.title,
      amount: data.amount,
      date: DateTime.fromISO(data.date, { zone: "utc" }),
      account: new AccountId(data.account),
      type: data.type as TransactionType,
      paidBy: new UserId(data.paidBy),
      tags: data.tags ?? [],
      notes: data.notes,
      categoryId: data.categoryId
        ? new SpendingCategoryId(data.categoryId)
        : undefined,
      cashbackCategoryId,
    });
    journal.updated();
    await Promise.all([
      this.transactionRepository.save(transaction),
      this.journalRepository.save(journal),
    ]);
    return mapTransactionToDetailedDto(transaction);
  }

  async editTransaction(
    transactionId: string,
    data: TransactionEditDto,
    userId?: string
  ) {
    const transaction = await this.transactionRepository.findById(
      new TransactionId(transactionId)
    );
    if (!transaction) {
      throw { code: 404, message: "Transaction not found" };
    }
    const journal = await this.getAccessibleJournal(
      transaction.journalId.value,
      userId,
      { write: true }
    );
    const effectiveAccountId = data.account ?? transaction.account.value;
    let effectiveAccount: AccountBasic | undefined;
    if (data.account && data.account !== transaction.account.value) {
      effectiveAccount = await this.ensureAccountCanBeSelected(data.account);
    }
    let cashbackCategoryId: CashbackCategoryId | undefined;
    if (data.cashbackCategoryId) {
      // No active-status recheck here: editing an older transaction must keep
      // working even when its card is no longer active.
      const account =
        effectiveAccount ??
        (await this.accountResolver.resolveOne(
          new AccountId(effectiveAccountId)
        ));
      if (!account) {
        throw journalErrors.accountNotFound;
      }
      cashbackCategoryId = await this.validateCashbackCategory(
        account,
        data.cashbackCategoryId
      );
    }
    transaction.edit({
      title: data.title,
      amount: data.amount,
      date: data.date ? DateTime.fromISO(data.date) : undefined,
      account: data.account ? new AccountId(data.account) : undefined,
      type: data.type as TransactionType,
      paidBy: data.paidBy ? new UserId(data.paidBy) : undefined,
      tags: data.tags,
      notes: data.notes,
      // Always include the key: an absent/empty categoryId means unlink,
      // which the domain interprets via key-presence (see Transaction.edit).
      categoryId: data.categoryId
        ? new SpendingCategoryId(data.categoryId)
        : undefined,
      cashbackCategoryId,
    });
    journal.updated();
    await Promise.all([
      this.transactionRepository.save(transaction),
      this.journalRepository.save(journal),
    ]);
  }

  private async ensureAccountCanBeSelected(
    accountId: string
  ): Promise<AccountBasic> {
    const account = await this.accountResolver.resolveOne(
      new AccountId(accountId)
    );
    if (!account) {
      throw journalErrors.accountNotFound;
    }
    if (account.status !== "active") {
      throw {
        code: 400,
        message: "Cannot select an inactive or expired account",
      };
    }
    return account;
  }

  private async validateCashbackCategory(
    account: AccountBasic,
    categoryId: string
  ): Promise<CashbackCategoryId> {
    if (account.type !== "credit") {
      throw journalErrors.cashbackAccountNotCredit;
    }
    const categories = await this.accountResolver.resolveCashbackCategories([
      account.id,
    ]);
    const belongsToAccount = (categories[account.id.value] ?? []).some(
      (category) => category.id.value === categoryId
    );
    if (!belongsToAccount) {
      throw journalErrors.cashbackCategoryNotFound;
    }
    return new CashbackCategoryId(categoryId);
  }

  async createRepayment(payload: RepaymentPayload, userId?: string) {
    const { accountId, statementMonth } = payload;
    const journal = await this.getAccessibleJournal(
      payload.journalId,
      userId,
      { write: true }
    );
    const account = await this.accountResolver.resolveOne(
      new AccountId(accountId)
    );
    if (!account) {
      throw journalErrors.accountNotFound;
    }
    const statementMonthStart = DateTime.fromFormat(statementMonth, "yyyyMM", {
      zone: "utc",
    }).set({ day: account?.statementDay });
    const statementMonthEnd = statementMonthStart.plus({ months: 1 });
    const transactions = await this.transactionRepository.findBy(journal.id, {
      accountIds: [account.id],
      dateRange: {
        start: statementMonthStart!,
        end: statementMonthEnd!,
      },
    });
    const repayment = RepaymentService.createRepayment(journal, {
      transactions,
      statementPeriod: Interval.fromDateTimes(
        statementMonthStart,
        statementMonthEnd
      ),
      date: DateTime.fromISO(payload.paymentDate, { zone: "utc" }),
    });
    journal.updated();
    await this.journalRepository.save(journal);
    return { id: repayment.id.value };
  }

  async addCollaborator(
    journalId: string,
    collaboratorId: string,
    permission: string,
    userId?: string
  ) {
    const journal = await this.getAccessibleJournal(journalId, userId, {
      write: true,
    });
    journal.addCollaborator(
      new UserId(collaboratorId),
      permission as JournalCollaboratorPermission
    );
    await this.journalRepository.save(journal);
  }

  async removeCollaborator(
    journalId: string,
    collaboratorId: string,
    userId?: string
  ) {
    const journal = await this.getAccessibleJournal(journalId, userId, {
      write: true,
    });
    journal.removeCollaborator(new UserId(collaboratorId));
    await this.journalRepository.save(journal);
  }

  async addTags(journalId: string, tags: string[], userId?: string) {
    const journal = await this.getAccessibleJournal(journalId, userId, {
      write: true,
    });
    journal.addTags(tags);
    await this.journalRepository.save(journal);
  }

  async removeTags(journalId: string, tags: string[], userId?: string) {
    const journal = await this.getAccessibleJournal(journalId, userId, {
      write: true,
    });
    journal.removeTags(tags);
    await this.journalRepository.save(journal);
  }

  async deleteTransaction(
    callerUserId: string,
    transactionId: string,
    userId?: string
  ) {
    const transaction = await this.transactionRepository.findById(
      new TransactionId(transactionId)
    );
    if (!transaction) {
      throw { code: 404, message: "Transaction not found" };
    }
    const journal = await this.getAccessibleJournal(
      transaction.journalId.value,
      userId ?? callerUserId,
      { write: true }
    );
    await this.transactionRepository.delete(transaction.id);
    journal.updated();
    await this.journalRepository.save(journal);
  }
}
