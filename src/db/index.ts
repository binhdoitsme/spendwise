"use node";
import { Pool } from "pg";
import { normalizeSslMode } from "./connection-url";

let pool: Pool | null = null;

export function getDbConnectionPool(): Pool {
  if (!pool) {
    pool = new Pool({
      // Ensure this environment variable is set. Deprecated sslmode aliases
      // (prefer/require/verify-ca) are rewritten to the verify-full behavior
      // pg v8 already applies, silencing the pg-connection-string warning.
      connectionString: normalizeSslMode(process.env.DATABASE_URL),
    });
  }
  return pool;
}
