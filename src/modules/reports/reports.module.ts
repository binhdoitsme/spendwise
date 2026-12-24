import { getDbConnectionPool } from "@/db";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  provideAccountRepository,
  provideCashbackCategoryRepository,
} from "../accounts/account.module";
import {
  provideJournalRepository,
  provideTransactionRepository,
} from "../journals/journal.module";
import { ReportServices } from "./application/services/account-report.service";
import { DrizzleAccountReportRepository } from "./infrastructure/db/repositories/account-report.repository";
import { DrizzleJournalReportRepository } from "./infrastructure/db/repositories/journal-report.repository";
import * as schema from "./infrastructure/db/schemas";
import { DrizzleReportAccountResolver } from "./infrastructure/external/account-resolver";
import { DrizzleReportCashbackCategoryReader } from "./infrastructure/external/cashback-category-reader";
import { DrizzleCashbackTransactionReader } from "./infrastructure/external/cashback-transaction-reader";
import { DrizzleReportJournalResolver } from "./infrastructure/external/journal-resolver";

export function provideReportServices(
  connectionPool: Pool = getDbConnectionPool()
) {
  const dbInstance = drizzle(connectionPool, { schema });
  const accountReportRepository = new DrizzleAccountReportRepository(
    dbInstance
  );
  const journalReportRepository = new DrizzleJournalReportRepository(
    dbInstance
  );
  const journalRepository = provideJournalRepository(connectionPool);
  const journalResolver = new DrizzleReportJournalResolver(journalRepository);
  const accountRepository = provideAccountRepository(connectionPool);
  const accountResolver = new DrizzleReportAccountResolver(accountRepository);
  const cashbackCategoryRepository =
    provideCashbackCategoryRepository(connectionPool);
  const transactionRepository = provideTransactionRepository(connectionPool);
  const cashbackTransactionReader = new DrizzleCashbackTransactionReader(
    journalRepository,
    transactionRepository
  );
  const cashbackCategoryReader = new DrizzleReportCashbackCategoryReader(
    cashbackCategoryRepository
  );
  return new ReportServices(
    accountReportRepository,
    journalReportRepository,
    accountResolver,
    journalResolver,
    cashbackTransactionReader,
    cashbackCategoryReader
  );
}
