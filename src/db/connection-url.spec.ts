import { normalizeSslMode } from "./connection-url";

function sslModeOf(url: string): string | null {
  return new URL(url).searchParams.get("sslmode");
}

describe("normalizeSslMode", () => {
  const deprecatedModes = ["prefer", "require", "verify-ca"];

  for (const mode of deprecatedModes) {
    it(`rewrites sslmode=${mode} to verify-full, keeping other params`, () => {
      const original =
        "postgres://user:pass@host:5432/db?sslmode=" +
        mode +
        "&options=-c%20search_path%3Dspendwise";
      const normalized = normalizeSslMode(original);

      expect(sslModeOf(normalized!)).toBe("verify-full");
      expect(new URL(normalized!).searchParams.get("options")).toBe(
        "-c search_path=spendwise"
      );
      expect(new URL(normalized!).username).toBe("user");
      expect(new URL(normalized!).hostname).toBe("host");
    });
  }

  it("leaves an explicit verify-full untouched", () => {
    const original = "postgres://user@host/db?sslmode=verify-full";

    expect(normalizeSslMode(original)).toBe(original);
  });

  it("leaves non-deprecated modes untouched", () => {
    for (const mode of ["disable", "no-verify"]) {
      const original = `postgres://user@host/db?sslmode=${mode}`;

      expect(normalizeSslMode(original)).toBe(original);
    }
  });

  it("leaves a URL without sslmode untouched", () => {
    const original = "postgres://user@host:5432/db";

    expect(normalizeSslMode(original)).toBe(original);
  });

  it("respects an explicit libpq compatibility opt-in", () => {
    const original =
      "postgres://user@host/db?uselibpqcompat=true&sslmode=require";

    expect(normalizeSslMode(original)).toBe(original);
  });

  it("returns undefined for undefined", () => {
    expect(normalizeSslMode(undefined)).toBeUndefined();
  });

  it("leaves an unparseable connection string untouched", () => {
    const original = "host=localhost sslmode=require";

    expect(normalizeSslMode(original)).toBe(original);
  });
});
