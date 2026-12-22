/**
 * Tears down the e2e environment: dev server -> throwaway Postgres -> temp
 * data dir -> runtime state file, then fails loudly if anything leaked.
 */
import fs from "node:fs";
import path from "node:path";
import {
  stopProcessTree,
  waitForPortClosed,
} from "./helpers/app-server";
import {
  RUNTIME_STATE_FILE,
  takeActiveRuntime,
  type RuntimeState,
} from "./helpers/session";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export default async function globalTeardown(): Promise<void> {
  if (!fs.existsSync(RUNTIME_STATE_FILE)) return;

  let state: RuntimeState;
  try {
    state = JSON.parse(
      fs.readFileSync(RUNTIME_STATE_FILE, "utf8")
    ) as RuntimeState;
  } catch (error) {
    // A truncated state file gives us nothing to clean up by; drop it and
    // fail loudly so leftover processes are cleaned up by hand.
    fs.rmSync(RUNTIME_STATE_FILE, { force: true });
    throw new Error(
      `Could not parse ${RUNTIME_STATE_FILE}; removed it. Check for leftover processes (lsof -ti :3100) and temp dirs under $TMPDIR.`,
      { cause: error }
    );
  }
  const active = takeActiveRuntime();

  if (active) {
    try {
      await active.app.stop();
    } finally {
      await active.db.stop();
    }
  } else {
    // Fallback when teardown did not share memory with setup: stop by pid.
    if (state.appPid !== null) {
      await stopProcessTree(state.appPid);
    }
    const pidFile = path.join(state.dataDir, "postmaster.pid");
    if (fs.existsSync(pidFile)) {
      const pgPid = Number(fs.readFileSync(pidFile, "utf8").split("\n")[0]);
      if (Number.isInteger(pgPid) && pgPid > 0 && isAlive(pgPid)) {
        process.kill(pgPid, "SIGINT");
        const deadline = Date.now() + 10_000;
        while (isAlive(pgPid) && Date.now() < deadline) await sleep(100);
        if (isAlive(pgPid)) process.kill(pgPid, "SIGKILL");
      }
    }
    fs.rmSync(state.dataDir, { recursive: true, force: true });
  }

  fs.rmSync(RUNTIME_STATE_FILE, { force: true });

  const problems: string[] = [];
  if (!(await waitForPortClosed(state.appPort, 5000))) {
    problems.push(`port ${state.appPort} is still open`);
  }
  if (fs.existsSync(state.dataDir)) {
    problems.push(`temp data dir still exists: ${state.dataDir}`);
  }
  if (fs.existsSync(RUNTIME_STATE_FILE)) {
    problems.push(`runtime state file still exists: ${RUNTIME_STATE_FILE}`);
  }
  if (problems.length > 0) {
    throw new Error(`e2e teardown did not clean up: ${problems.join("; ")}`);
  }
}
