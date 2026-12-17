import { createHash } from "node:crypto";

export const ETAG_VERSION = 1;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalize(item));
  }
  if (isPlainObject(value)) {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = canonicalize(value[key]);
    }
    return result;
  }
  return value;
}

export function computeEtag(value: unknown): string {
  const serialized = JSON.stringify(canonicalize(value)) ?? "null";
  const hash = createHash("sha256").update(serialized).digest("hex");
  return `"${hash}"`;
}

export function etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean {
  if (!ifNoneMatch) {
    return false;
  }
  const target = etag.replace(/^W\//, "");
  return ifNoneMatch.split(",").some((candidate) => {
    const trimmed = candidate.trim();
    if (trimmed === "*") {
      return true;
    }
    return trimmed.replace(/^W\//, "") === target;
  });
}
