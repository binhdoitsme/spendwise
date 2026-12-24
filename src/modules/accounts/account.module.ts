import { getDbConnectionPool } from "@/db";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { provideUserRepository } from "../users/users.module";
import { AccountService } from "./application/services/account.service";
import { CashbackCategoryService } from "./application/services/cashback-category.service";
import { DrizzleAccountRepository } from "./infrastructure/db/repositories/account.repository";
import { DrizzleCashbackCategoryRepository } from "./infrastructure/db/repositories/cashback-category.repository";
import * as schema from "./infrastructure/db/schemas";
import { DrizzleAccountUserResolver } from "./infrastructure/external/user-resolver";

export function provideAccountRepository(connectionPool: Pool) {
  const dbInstance = drizzle(connectionPool, { schema });
  return new DrizzleAccountRepository(dbInstance);
}

export function provideAccountServices(
  connectionPool: Pool = getDbConnectionPool()
) {
  const accountRepository = provideAccountRepository(connectionPool);
  const userRepository = provideUserRepository(connectionPool);
  const userResolver = new DrizzleAccountUserResolver(userRepository);
  return new AccountService(accountRepository, userResolver);
}

export function provideCashbackCategoryRepository(
  connectionPool: Pool = getDbConnectionPool()
) {
  const dbInstance = drizzle(connectionPool, { schema });
  return new DrizzleCashbackCategoryRepository(dbInstance);
}

export function provideCashbackServices(
  connectionPool: Pool = getDbConnectionPool()
) {
  return new CashbackCategoryService(
    provideCashbackCategoryRepository(connectionPool),
    provideAccountRepository(connectionPool)
  );
}
