/**
 * pg-connection-string (bundled with pg v8) treats `sslmode=prefer|require|verify-ca`
 * as aliases for `verify-full`, but emits a deprecation warning on every parse and
 * promises weaker libpq semantics in the next major version (pg-connection-string
 * v3 / pg v9). Rewriting those aliases to the explicit `sslmode=verify-full`
 * keeps today's behavior, silences the warning, and makes the security level
 * independent of the pg major version.
 */
const DEPRECATED_SSL_MODES = ["prefer", "require", "verify-ca"];

export function normalizeSslMode(
  connectionString?: string
): string | undefined {
  if (!connectionString) {
    return connectionString;
  }
  try {
    const url = new URL(connectionString);
    // An explicit libpq compatibility opt-in wins: leave it untouched.
    if (url.searchParams.get("uselibpqcompat") === "true") {
      return connectionString;
    }
    const sslmode = url.searchParams.get("sslmode");
    if (sslmode && DEPRECATED_SSL_MODES.includes(sslmode)) {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }
    return connectionString;
  } catch {
    // Not a parseable URL (e.g. a pg keyword/value string): leave it untouched
    // rather than risk corrupting a connection string we cannot inspect.
    return connectionString;
  }
}
