/**
 * Throwaway Postgres lifecycle for the e2e suite.
 *
 * Starts real Postgres binaries (embedded-postgres) on a free port with a
 * fresh temp data dir; stopping wipes the dir. The developer's docker DB
 * (port 54333) is never touched.
 */
import EmbeddedPostgres from "embedded-postgres";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

export interface ThrowawayDb {
  databaseUrl: string;
  port: number;
  dataDir: string;
  /** Stops Postgres and removes the temp data dir. Idempotent. */
  stop: () => Promise<void>;
}

const MAX_START_ATTEMPTS = 5;
const DB_USER = "spendwise";
const DB_PASSWORD = "spendwise";

function getAvailablePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Failed to allocate a port")));
        return;
      }
      const { port } = address;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

export async function startThrowawayDb(): Promise<ThrowawayDb> {
  let lastError: unknown = new Error("embedded postgres startup failed");

  for (let attempt = 1; attempt <= MAX_START_ATTEMPTS; attempt += 1) {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "spendwise-e2e-"));
    const port = await getAvailablePort();
    const logBuffer: string[] = [];
    const appendLog = (message: unknown) => {
      logBuffer.push(String(message));
      if (logBuffer.length > 50) logBuffer.shift();
    };

    const pg = new EmbeddedPostgres({
      databaseDir: dataDir,
      user: DB_USER,
      password: DB_PASSWORD,
      port,
      persistent: false,
      initdbFlags: ["--encoding=UTF8", "--locale=C"],
      onLog: appendLog,
      onError: appendLog,
    });

    try {
      await pg.initialise();
      await pg.start();
    } catch (error) {
      lastError = new Error(
        `attempt ${attempt} failed: ${String(error)}\n${logBuffer.join("\n")}`,
        { cause: error }
      );
      try {
        await pg.stop();
      } catch {
        // ignore cleanup failure for a cluster that never started
      }
      fs.rmSync(dataDir, { recursive: true, force: true });
      continue;
    }

    let stopped = false;
    const stop = async () => {
      if (stopped) return;
      stopped = true;
      try {
        await pg.stop();
      } finally {
        fs.rmSync(dataDir, { recursive: true, force: true });
      }
    };

    return {
      databaseUrl: `postgres://${DB_USER}:${DB_PASSWORD}@localhost:${port}/postgres`,
      port,
      dataDir,
      stop,
    };
  }

  throw new Error(
    `Failed to start throwaway postgres after ${MAX_START_ATTEMPTS} attempts: ${String(lastError)}`
  );
}

/** Applies the Drizzle migrations to the given database via `drizzle-kit migrate`. */
export async function execMigrations(databaseUrl: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn("pnpm", ["run", "drizzle:up"], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    child.stdout.on("data", (chunk) => (output += String(chunk)));
    child.stderr.on("data", (chunk) => (output += String(chunk)));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`drizzle:up failed (exit ${code}):\n${output}`));
    });
  });
}
