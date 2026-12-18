import { spendingCategories } from "@/modules/spending-categories/infrastructure/db/schemas";
import { UserId } from "@/modules/shared/domain/identifiers";
import { ListingOptions } from "@/modules/shared/domain/specs";
import { and, asc, desc, eq, inArray, notInArray, or } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { Journal, JournalId } from "../../../domain/journal";
import { JournalRepository } from "../../../domain/repositories";
import { RichJournal } from "../../../domain/rich-journal";
import {
  mapJournalFromDomain,
  mapJournalToDomain,
  mapRepaymentFromDomain,
  mapTransactionToDomain,
} from "../mappers";
import * as schema from "../schemas";
import {
  collaborators,
  journalAccounts,
  journals,
  repayments,
  tags,
  transactions,
} from "../schemas";

export class DrizzleJournalRepository implements JournalRepository {
  constructor(private readonly dbInstance: NodePgDatabase<typeof schema>) {}

  async findById(journalId: JournalId): Promise<Journal | undefined> {
    const schema = await this.dbInstance.query.journals.findFirst({
      where: eq(journals.id, journalId.value),
      with: {
        accounts: true,
        collaborators: true,
        tags: true,
        repayments: true,
      },
    });
    return schema ? mapJournalToDomain(schema) : undefined;
  }

  async findByIdWithTransactions(
    journalId: JournalId,
    transactionOptions?: ListingOptions
  ): Promise<RichJournal | undefined> {
    const journalSchema = await this.dbInstance.query.journals.findFirst({
      where: eq(journals.id, journalId.value),
      with: {
        accounts: true,
        collaborators: true,
        tags: true,
        repayments: true,
      },
    });
    if (!journalSchema) {
      return undefined;
    }
    const transactions = await this.dbInstance.query.transactions.findMany({
      where: eq(schema.transactions.journalId, journalId.value),
      limit: transactionOptions?.limit,
      offset: transactionOptions?.offset,
      orderBy: transactionOptions?.orderBy
        ? [
            (transactionOptions?.orderDesc ? desc : asc)(
              schema.transactions[
                transactionOptions.orderBy as keyof typeof schema.transactions.$inferSelect
              ]
            ),
          ]
        : undefined,
    });
    const journal = mapJournalToDomain(journalSchema);
    const transactionList = transactions
      .map((row) => mapTransactionToDomain(row))
      .filter(Boolean);
    return new RichJournal(journal, transactionList);
  }

  async findByUser(userId: UserId): Promise<Journal[]> {
    const rows = await this.dbInstance
      .selectDistinct({
        journalId: journals.id,
      })
      .from(journals)
      .leftJoin(collaborators, eq(journals.id, collaborators.journalId))
      .where(
        or(
          eq(journals.ownerId, userId.value),
          eq(collaborators.userId, userId.value)
        )
      );
    const journalIds = [...new Set(rows.map((row) => row.journalId))];
    if (!journalIds.length) {
      return [];
    }

    const schemas = await this.dbInstance.query.journals.findMany({
      where: or(
        eq(journals.ownerId, userId.value),
        inArray(journals.id, journalIds)
      ),
      with: {
        accounts: true,
        collaborators: true,
        tags: true,
        repayments: true,
      },
    });

    return schemas.map((schema) => mapJournalToDomain(schema));
  }

  async save(journal: Journal): Promise<void> {
    const [journalSchema, accountSchemas, collaboratorSchemas, tagSchemas] =
      mapJournalFromDomain(journal);
    await this.dbInstance.transaction(async (tx) => {
      await tx
        .insert(journals)
        .values(journalSchema)
        .onConflictDoUpdate({
          target: journals.id,
          set: {
            title: journalSchema.title,
            requiresApproval: journalSchema.requiresApproval,
            isArchived: journalSchema.isArchived,
            updatedAt: journalSchema.updatedAt,
          },
        });
      const promises = new Array<Promise<unknown>>();
      if (accountSchemas.length) {
        promises.push(
          tx
            .insert(journalAccounts)
            .values(accountSchemas)
            .onConflictDoNothing()
        );
      }
      const accountIds = accountSchemas.map(({ accountId }) => accountId);
      promises.push(
        tx
          .delete(journalAccounts)
          .where(
            and(
              eq(journalAccounts.journalId, journal.id.value),
              notInArray(journalAccounts.accountId, accountIds)
            )
          )
      );
      if (tagSchemas.length) {
        promises.push(tx.insert(tags).values(tagSchemas).onConflictDoNothing());
      }
      const tagIds = tagSchemas
        .map(({ id }) => id)
        .filter(Boolean)
        .map((id) => id!);
      promises.push(
        tx
          .delete(tags)
          .where(
            and(
              eq(tags.journalId, journal.id.value),
              notInArray(tags.id, tagIds)
            )
          )
      );
      if (collaboratorSchemas.length) {
        promises.push(
          tx
            .insert(collaborators)
            .values(collaboratorSchemas)
            .onConflictDoNothing()
        );
      }
      const collaboratorIds = collaboratorSchemas.map(({ userId }) => userId);
      promises.push(
        tx
          .delete(collaborators)
          .where(
            and(
              eq(collaborators.journalId, journal.id.value),
              notInArray(collaborators.userId, collaboratorIds)
            )
          )
      );
      const repayments = journal.repayments.map(mapRepaymentFromDomain);
      if (repayments.length) {
        // TODO: do NOT insert duplicate rows w.r.t [account_id, journal_id, statement_period]
        promises.push(
          tx
            .insert(schema.repayments)
            .values(repayments)
            .onConflictDoUpdate({
              target: [
                schema.repayments.accountId,
                schema.repayments.journalId,
                schema.repayments.statementPeriodStart,
              ],
              set: { amount: schema.repayments.amount },
            })
        );
      }
      await Promise.all(promises);
    });
  }

  async delete(journalId: JournalId): Promise<void> {
    await this.dbInstance.transaction(async (tx) => {
      await tx
        .delete(transactions)
        .where(eq(transactions.journalId, journalId.value));
      await tx
        .delete(spendingCategories)
        .where(eq(spendingCategories.journalId, journalId.value));
      await tx
        .delete(repayments)
        .where(eq(repayments.journalId, journalId.value));
      await tx.delete(tags).where(eq(tags.journalId, journalId.value));
      await tx
        .delete(collaborators)
        .where(eq(collaborators.journalId, journalId.value));
      await tx
        .delete(journalAccounts)
        .where(eq(journalAccounts.journalId, journalId.value));
      await tx.delete(journals).where(eq(journals.id, journalId.value));
    });
  }
}
