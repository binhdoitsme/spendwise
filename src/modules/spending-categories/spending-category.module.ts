import { getDbConnectionPool } from "@/db";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { SpendingCategoryServices } from "./application/services/spending-category.service";
import { DrizzleSpendingCategoryRepository } from "./infrastructure/db/repositories/spending-category.repository";
import * as schema from "./infrastructure/db/schemas";
import { JournalServiceAccessChecker } from "./infrastructure/external/journal-access-checker";

export function provideSpendingCategoryServices(
  connectionPool: Pool = getDbConnectionPool()
) {
  const dbInstance = drizzle(connectionPool, { schema });
  const spendingCategoryRepository = new DrizzleSpendingCategoryRepository(
    dbInstance
  );
  const journalAccessChecker = new JournalServiceAccessChecker(
    provideJournalServices(connectionPool)
  );
  return new SpendingCategoryServices(
    spendingCategoryRepository,
    journalAccessChecker
  );
}
