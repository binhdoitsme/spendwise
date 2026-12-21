/**
 * Smoke check for the throwaway Postgres lifecycle used by the e2e suite.
 * Run with: pnpm e2e:db-smoke
 *
 * Proves: an ephemeral embedded Postgres starts on a free port, the spendwise
 * schema + Drizzle migrations apply cleanly (reporting views included), and
 * stopping removes the temp data directory without touching the docker DB.
 */
import { Client } from "pg";
import fs from "node:fs";
import { execMigrations, startThrowawayDb } from "./db";

async function main() {
  const db = await startThrowawayDb();
  const { databaseUrl } = db;
  console.log(`throwaway postgres listening on port ${db.port}`);

  const setupClient = new Client({ connectionString: databaseUrl });
  await setupClient.connect();
  await setupClient.query(`CREATE SCHEMA IF NOT EXISTS "spendwise"`);
  await setupClient.end();

  await execMigrations(databaseUrl);

  const verifyClient = new Client({ connectionString: databaseUrl });
  await verifyClient.connect();
  const views = await verifyClient.query<{ viewname: string }>(
    `SELECT viewname FROM pg_views WHERE schemaname = 'spendwise' ORDER BY viewname`
  );
  const viewNames = views.rows.map((row) => row.viewname);
  console.log("views:", viewNames);
  const tables = await verifyClient.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'spendwise'`
  );
  console.log("tables:", tables.rows.length);
  await verifyClient.end();

  await db.stop();

  if (fs.existsSync(db.dataDir)) {
    throw new Error(`temp data dir leaked: ${db.dataDir}`);
  }
  if (!viewNames.includes("monthly_account_reports")) {
    throw new Error("expected monthly_account_reports view after migrations");
  }
  if (tables.rows.length === 0) {
    throw new Error("expected tables in spendwise schema after migrations");
  }
  console.log("throwaway db lifecycle OK");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
