/**
 * Boots the e2e environment: throwaway embedded Postgres -> spendwise schema
 * -> Drizzle migrations -> dev server on port 3100 -> route warm-up.
 *
 * Crash safety: the runtime state file is written as soon as the database
 * exists (appPid null) and refreshed when the dev server is up. Any failure
 * below stops whatever already started, removes the temp data dir and the
 * state file, then rethrows. If the runner is hard-killed instead, the state
 * file survives and the next run refuses to start with remediation steps.
 */
import { Client } from "pg";
import fs from "node:fs";
import { E2E_APP_PORT } from "../playwright.config";
import { startAppServer, type AppServer } from "./helpers/app-server";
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

  const writeState = (appPid: number | null) => {
    const state: RuntimeState = {
      databaseUrl: db.databaseUrl,
      dbPort: db.port,
      dataDir: db.dataDir,
      appPort: E2E_APP_PORT,
      appPid,
    };
    fs.writeFileSync(RUNTIME_STATE_FILE, JSON.stringify(state, null, 2));
  };

  // Record the database immediately: if the runner dies before the teardown
  // hook can run, the next start sees this file and reports the leftovers.
  writeState(null);

  let app: AppServer | undefined;
  try {
    const setupClient = new Client({ connectionString: db.databaseUrl });
    await setupClient.connect();
    await setupClient.query(`CREATE SCHEMA IF NOT EXISTS "spendwise"`);
    await setupClient.end();

    await execMigrations(db.databaseUrl);

    app = await startAppServer({
      databaseUrl: db.databaseUrl,
      port: E2E_APP_PORT,
    });
    writeState(app.pid);

    // Warm the routes the first chapter hits: turbopack compiles on demand.
    for (const route of ["/", "/auth/sign-in"]) {
      try {
        await fetch(`http://localhost:${E2E_APP_PORT}${route}`);
      } catch {
        // The readiness poll already proved the server answers; a warm-up
        // miss only costs the first test a slower compile.
      }
    }

    setActiveRuntime({ db, app });
  } catch (error) {
    // Setup failures do not run globalTeardown, so clean up here.
    if (app) {
      try {
        await app.stop();
      } catch {
        // keep cleaning up the database
      }
    }
    try {
      await db.stop();
    } catch {
      // the original error is the one worth reporting
    }
    fs.rmSync(RUNTIME_STATE_FILE, { force: true });
    throw error;
  }
}
