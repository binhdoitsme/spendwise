import {
  AccountId,
  CashbackCategoryId,
} from "@/modules/shared/domain/identifiers";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { CashbackCategory } from "../../../domain/cashback-category";
import { CashbackCategoryRepository } from "../../../domain/repositories";
import * as schema from "../schemas";
import {
  cashbackCategories,
  mapCashbackCategoryFromDomain,
  mapCashbackCategoryToDomain,
} from "../schemas";

type CashbackTransaction = Parameters<
  Parameters<NodePgDatabase<typeof schema>["transaction"]>[0]
>[0];

export class DrizzleCashbackCategoryRepository
  implements CashbackCategoryRepository
{
  constructor(private readonly dbInstance: NodePgDatabase<typeof schema>) {}

  async findByAccount(accountId: AccountId): Promise<CashbackCategory[]> {
    const result = await this.dbInstance.query.cashbackCategories.findMany({
      where: eq(cashbackCategories.accountId, accountId.value),
      orderBy: [asc(cashbackCategories.createdAt), asc(cashbackCategories.id)],
    });
    return result.map(mapCashbackCategoryToDomain);
  }

  async findById(
    id: CashbackCategoryId
  ): Promise<CashbackCategory | undefined> {
    return await this.dbInstance.query.cashbackCategories
      .findFirst({
        where: eq(cashbackCategories.id, id.value),
      })
      .then((result) =>
        result ? mapCashbackCategoryToDomain(result) : undefined
      );
  }

  async save(category: CashbackCategory): Promise<void> {
    await this.dbInstance.transaction(async (tx) => {
      await this.saveWithinTransaction(tx, category);
    });
  }

  async replaceAll(
    accountId: AccountId,
    categories: CashbackCategory[],
    removedIds: CashbackCategoryId[]
  ): Promise<void> {
    await this.dbInstance.transaction(async (tx) => {
      if (removedIds.length > 0) {
        await tx
          .delete(cashbackCategories)
          .where(
            and(
              eq(cashbackCategories.accountId, accountId.value),
              inArray(
                cashbackCategories.id,
                removedIds.map((id) => id.value)
              )
            )
          );
      }
      // Save non-default rows first and the default last, so the default's
      // clearing update never clears another row that is about to be default.
      const ordered = [...categories].sort(
        (left, right) => Number(left.isDefault) - Number(right.isDefault)
      );
      for (const category of ordered) {
        await this.saveWithinTransaction(tx, category);
      }
    });
  }

  private async saveWithinTransaction(
    tx: CashbackTransaction,
    category: CashbackCategory
  ): Promise<void> {
    const row = mapCashbackCategoryFromDomain(category);
    if (category.isDefault) {
      await tx
        .update(cashbackCategories)
        .set({
          isDefault: false,
          updatedAt: row.updatedAt,
        })
        .where(
          and(
            eq(cashbackCategories.accountId, category.accountId.value),
            eq(cashbackCategories.isDefault, true),
            ne(cashbackCategories.id, category.id.value)
          )
        );
    }
    await tx
      .insert(cashbackCategories)
      .values(row)
      .onConflictDoUpdate({
        target: cashbackCategories.id,
        set: {
          name: row.name,
          rateBps: row.rateBps,
          capPerMonth: row.capPerMonth,
          isDefault: row.isDefault,
          updatedAt: row.updatedAt,
        },
      });
  }

  async delete(id: CashbackCategoryId): Promise<void> {
    await this.dbInstance
      .delete(cashbackCategories)
      .where(eq(cashbackCategories.id, id.value));
  }
}
