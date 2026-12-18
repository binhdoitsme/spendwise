import { appConfig } from "@/config/appConfig";
import { getCurrentUserId } from "./current-user";

const headersWith = (value?: string) => {
  const store = new Map<string, string>();
  if (value !== undefined) {
    store.set(appConfig.userIdHeader, value);
  }
  return {
    has: (name: string) => store.has(name),
    get: (name: string) => store.get(name) ?? null,
  } as unknown as Headers;
};

describe("getCurrentUserId", () => {
  it("returns the user id from a JSON payload header", async () => {
    const header = JSON.stringify({ userId: "u1", email: "a@b.com" });
    await expect(getCurrentUserId(headersWith(header))).resolves.toBe("u1");
  });

  it("returns undefined when the header is absent", async () => {
    await expect(getCurrentUserId(headersWith())).resolves.toBeUndefined();
  });

  it('returns undefined for the literal "undefined" header instead of throwing', async () => {
    // request.headers.set(name, JSON.stringify(undefined)) writes "undefined"
    await expect(
      getCurrentUserId(headersWith("undefined"))
    ).resolves.toBeUndefined();
  });

  it("returns undefined for malformed JSON instead of throwing", async () => {
    await expect(
      getCurrentUserId(headersWith("{not json"))
    ).resolves.toBeUndefined();
  });

  it("returns undefined when the payload has no userId", async () => {
    await expect(
      getCurrentUserId(headersWith(JSON.stringify({ email: "a@b.com" })))
    ).resolves.toBeUndefined();
  });
});
