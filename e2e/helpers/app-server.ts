/**
 * Spawns `pnpm run dev` against the throwaway database and waits until it
 * answers. Spawned as its own process group so stopping kills pnpm and the
 * Next.js dev server children together.
 */
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";

export interface AppServer {
  pid: number;
  stop: () => Promise<void>;
}

const READY_TIMEOUT_MS = 120_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isPortOpen(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "localhost" });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
    socket.setTimeout(1000, () => done(false));
  });
}

export async function waitForPortClosed(
  port: number,
  timeoutMs: number
): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortOpen(port))) return true;
    await sleep(150);
  }
  return !(await isPortOpen(port));
}

function killGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch {
    try {
      process.kill(pid, signal);
    } catch {
      // already gone
    }
  }
}

/** SIGTERM the process group, escalate to SIGKILL after 5s. */
export async function stopProcessTree(pid: number): Promise<void> {
  killGroup(pid, "SIGTERM");
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
    } catch {
      return;
    }
    await sleep(100);
  }
  killGroup(pid, "SIGKILL");
  await sleep(200);
}

export async function startAppServer(opts: {
  databaseUrl: string;
  port: number;
}): Promise<AppServer> {
  const baseUrl = `http://localhost:${opts.port}`;

  if (await isPortOpen(opts.port)) {
    throw new Error(
      `Port ${opts.port} is already in use — stop whatever is listening there (lsof -ti :${opts.port}) and re-run.`
    );
  }

  const logLines: string[] = [];
  const devLogFile = process.env.E2E_DEV_LOG;
  const append = (chunk: Buffer) => {
    const text = chunk.toString();
    logLines.push(text);
    if (logLines.length > 200) logLines.splice(0, logLines.length - 200);
    if (devLogFile) {
      try {
        fs.appendFileSync(devLogFile, text);
      } catch {
        // debug log is best-effort
      }
    }
  };

  const child: ChildProcess = spawn(
    "pnpm",
    ["run", "dev", "--port", String(opts.port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: opts.databaseUrl,
        PORT: String(opts.port),
        TZ: "UTC",
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    }
  );
  child.stdout?.on("data", append);
  child.stderr?.on("data", append);

  let exited = false;
  const exitPromise = new Promise<void>((resolve) => {
    child.once("exit", () => {
      exited = true;
      resolve();
    });
  });

  const pid = child.pid;
  if (!pid) {
    throw new Error("Failed to spawn the dev server (no pid)");
  }

  const stop = async () => {
    if (exited) return;
    killGroup(child.pid!, "SIGTERM");
    const result = await Promise.race([
      exitPromise.then(() => "exited" as const),
      sleep(5000).then(() => "timeout" as const),
    ]);
    if (result === "timeout") {
      killGroup(child.pid!, "SIGKILL");
      await Promise.race([exitPromise, sleep(2000)]);
    }
  };

  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (exited) {
      throw new Error(
        `Dev server exited before becoming ready:\n${logLines.join("")}`
      );
    }
    try {
      const response = await fetch(`${baseUrl}/auth/sign-in`, {
        redirect: "manual",
      });
      if (response.status < 500) {
        return { pid, stop };
      }
    } catch {
      // not listening yet
    }
    await sleep(500);
  }

  await stop();
  throw new Error(
    `Dev server did not become ready within ${READY_TIMEOUT_MS / 1000}s:\n${logLines.join("")}`
  );
}
