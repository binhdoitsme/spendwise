/**
 * Boots the e2e environment: throwaway embedded Postgres -> spendwise schema
 * -> Drizzle migrations -> dev server on port 3100 -> route warm-up.
 */
import { Client } from "pg";
import fs from "node:fs";
import { E2E_APP_PORT } from "../playwright.config";
import { startAppServer } from "./helpers/app-server";
import { execMigrations, startThrowawayDb } from "./helpers/db";
import {
  RUNTIME_STATE_FILE,
  setActiveRuntime,
  type RuntimeState,
} from "./helpers/session";

export default async function globalSetup(): Promise<void> {
  // The app treats all dates as UTC. Run the throwaway Postgres, migrations
  // and dev server on UTC too so month buckets and date inputs agree on any
  // developer machine.
  process.env.TZ = "UTC";

  if (fs.existsSync(RUNTIME_STATE_FILE)) {
    throw new Error(
      `Stale e2e state found at ${RUNTIME_STATE_FILE} — a previous run crashed. ` +
        `Stop leftovers (lsof -ti :${E2E_APP_PORT}) and delete ${RUNTIME_STATE_FILE}, then re-run.`
    );
  }

  const db = await startThrowawayDb();

  const setupClient = new Client({ connectionString: db.databaseUrl });
  await setupClient.connect();
  await setupClient.query(`CREATE SCHEMA IF NOT EXISTS "spendwise"`);
  await setupClient.end();

  await execMigrations(db.databaseUrl);

  const app = await startAppServer({
    databaseUrl: db.databaseUrl,
    port: E2E_APP_PORT,
  });

  // Warm the routes the first chapter hits: turbopack compiles on demand.
  for (const route of ["/", "/auth/sign-in"]) {
    try {
      await fetch(`http://localhost:${E2E_APP_PORT}${route}`);
    } catch {
      // The readiness poll already proved the server answers; a warm-up miss
      // only costs the first test a slower compile.
    }
  }

  setActiveRuntime({ db, app });

  const state: RuntimeState = {
    databaseUrl: db.databaseUrl,
    dbPort: db.port,
    dataDir: db.dataDir,
    appPort: E2E_APP_PORT,
    appPid: app.pid,
  };
  fs.writeFileSync(RUNTIME_STATE_FILE, JSON.stringify(state, null, 2));
}
