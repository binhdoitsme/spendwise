/**
 * Shared runtime handles between global setup and teardown.
 *
 * Playwright runs both hooks in the same runner process, so the live
 * ThrowawayDb/AppServer handles can be handed over in memory. The runtime
 * state file is the durable fallback (and the stale-run detector).
 */
import type { AppServer } from "./app-server";
import type { ThrowawayDb } from "./db";

export const RUNTIME_STATE_FILE = "e2e/.runtime-state.json";

export interface RuntimeState {
  databaseUrl: string;
  dbPort: number;
  dataDir: string;
  appPort: number;
  /** Null while setup has the database up but not yet the dev server. */
  appPid: number | null;
}

let activeRuntime: { db: ThrowawayDb; app: AppServer } | null = null;

export function setActiveRuntime(runtime: {
  db: ThrowawayDb;
  app: AppServer;
}): void {
  activeRuntime = runtime;
}

export function takeActiveRuntime(): {
  db: ThrowawayDb;
  app: AppServer;
} | null {
  const runtime = activeRuntime;
  activeRuntime = null;
  return runtime;
}
