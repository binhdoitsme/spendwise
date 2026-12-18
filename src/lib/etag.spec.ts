import { canonicalize, computeEtag, etagMatches } from "./etag";

describe("canonicalize", () => {
  it("sorts object keys recursively", () => {
    expect(canonicalize({ b: 1, a: { d: 2, c: 3 } })).toEqual({ a: { c: 3, d: 2 }, b: 1 });
  });
  it("keeps array order", () => {
    expect(canonicalize([{ b: 1, a: 2 }, 3])).toEqual([{ a: 2, b: 1 }, 3]);
  });
});

describe("computeEtag", () => {
  it("is stable for reordered object keys", () => {
    expect(computeEtag({ a: 1, b: 2 })).toBe(computeEtag({ b: 2, a: 1 }));
  });
  it("changes when a nested value changes", () => {
    expect(computeEtag({ a: { b: [1, 2] } })).not.toBe(computeEtag({ a: { b: [1, 3] } }));
  });
  it("is a quoted strong etag", () => {
    expect(computeEtag({})).toMatch(/^"[0-9a-f]{64}"$/);
  });
});

describe("etagMatches", () => {
  const etag = computeEtag({ a: 1 });
  it("returns false without a header", () => {
    expect(etagMatches(null, etag)).toBe(false);
  });
  it("matches an exact value", () => {
    expect(etagMatches(etag, etag)).toBe(true);
  });
  it("matches weak and listed values", () => {
    expect(etagMatches(`W/${etag}`, etag)).toBe(true);
    expect(etagMatches(`"other", ${etag}`, etag)).toBe(true);
  });
  it("matches *", () => {
    expect(etagMatches("*", etag)).toBe(true);
  });
  it("does not match a different value", () => {
    expect(etagMatches(computeEtag({ a: 2 }), etag)).toBe(false);
  });
});
