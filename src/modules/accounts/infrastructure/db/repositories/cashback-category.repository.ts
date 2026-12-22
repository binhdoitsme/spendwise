import {
  AccountId,
  CashbackCategoryId,
} from "@/modules/shared/domain/identifiers";
import { and, asc, eq, ne } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";
import { CashbackCategory } from "../../../domain/cashback-category";
import { CashbackCategoryRepository } from "../../../domain/repositories";
import * as schema from "../schemas";
import {
  cashbackCategories,
  mapCashbackCategoryFromDomain,
  mapCashbackCategoryToDomain,
} from "../schemas";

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
    const row = mapCashbackCategoryFromDomain(category);
    await this.dbInstance.transaction(async (tx) => {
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
    });
  }

  async delete(id: CashbackCategoryId): Promise<void> {
    await this.dbInstance
      .delete(cashbackCategories)
      .where(eq(cashbackCategories.id, id.value));
  }
}
