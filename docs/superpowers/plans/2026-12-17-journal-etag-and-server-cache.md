# Journal ETag Revalidation + Server Cache Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the journal detail page revalidate against a content-hash ETag on every load (304 with no body when unchanged), and serve the journal read from a shared server cache so an unchanged request never touches Postgres.

**Architecture:** The etag is a SHA-256 of the canonical JSON of the `JournalDetailedDto` the route returns, computed in the route so etag and body can never disagree. The FE (IndexedDB via Dexie) sends its cached etag as `If-None-Match`, keeps the cache on 304 and replaces it on 200. Phase 2 wraps the journal read in `"use cache: remote"` (Cache Components, Vercel Runtime Cache) tagged per journal/account/category/user and invalidated with immediate expiry after every mutation.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Drizzle ORM, Dexie/IndexedDB, axios, Jest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-journal-etag-revalidation-design.md` (Phase 1) and `docs/superpowers/specs/2026-12-17-journal-read-server-cache-design.md` (Phase 2). Read both before starting.

**Branch note:** the working tree already has uncommitted work from other tasks. Do not commit unrelated files; stage only the files each task names.

## Global Constraints

- pnpm only; no npm/yarn lockfiles.
- 2-space indent, double quotes, semicolons, trailing commas in multiline literals.
- Files/folders kebab-case; classes PascalCase; suffix vocabulary `XDto`, `XSchema`, `mapXToY`, `xErrors`.
- Import via `@/` across areas, relative within a module.
- Domain must not import Drizzle, Next.js, or React.
- `pnpm lint` and `pnpm test` must pass before each task is claimed done.
- Etag format: strong entity-tag `"<64 hex chars>"` (quoted).
- `ETAG_VERSION = 1`, folded into the hash input first.
- `Cache-Control: no-cache` on journal responses (never `no-store`, never `s-maxage`).
- Invalidation uses immediate expiry: `revalidateTag(tag, { expire: 0 })`.
- Cache tags: `journal:<id>`, `user:<id>`, `account:<id>`, `category:<id>`.

## Review Focus

- A journal whose transactions were cached from another journal (the repository currently loads all transactions) - expected: only this journal's transactions, so the cache and etag are per-journal.
- Two writes in the same second (tag added right after a transaction edit) - expected: the etag changes; nothing is lost to timestamp precision.
- A tag or collaborator change - expected: the next load shows it (this is the reported bug).
- A user opening a journal they are not a collaborator of - expected: 404/403, never another user's cached payload.
- A cached payload served after an account was renamed or deleted - expected: refreshed within `expire` at worst, immediately after the accounts route invalidates.

---

## Phase 0: Cache Components migration (prerequisite for Phase 2)

Phase 1 does not depend on Phase 0 and can ship alone. Phase 2 cannot start
until Phase 0 is done, because `"use cache: remote"` requires
`cacheComponents: true`.

### Task 0.1: Enable `cacheComponents` and move header reads behind Suspense

**Files:**
- Modify: `next.config.ts`
- Modify: `src/app/layout.tsx`
- Modify: `src/app/journals/layout.tsx`
- Modify: `src/app/journals/[id]/page.tsx`
- Modify: `src/app/accounts/page.tsx`
- Test: `pnpm build`

**Interfaces:**
- Consumes: nothing.
- Produces: `cacheComponents: true` in the Next config; every server component that reads `headers()` wrapped in `<Suspense>` with a skeleton fallback.

- [ ] **Step 1: Add the flag and run the build to see the real failures**

Set `cacheComponents: true` in `next.config.ts`:

```ts
const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: { root: path.resolve(__dirname) },
};
```

Run: `pnpm build`
Expected: FAIL, first on `Route segment config "dynamic" is not compatible with nextConfig.cacheComponents` at `src/app/layout.tsx`.

- [ ] **Step 2: Remove `export const dynamic = "force-dynamic"` from `src/app/layout.tsx`**

The layout reads per-request headers, which Cache Components handles by deferring them behind Suspense instead.

- [ ] **Step 3: Wrap the header-reading part of the root layout in Suspense**

Split the user lookup into an async component and keep the providers in the layout:

```tsx
async function Shell({ children }: { children: React.ReactNode }) {
  const headerStore = await headers();
  const userId = await getCurrentUserId(headerStore);
  const userService = provideUserServices();
  const user = userId ? await userService.getUserById(userId) : undefined;
  return (
    <AuthProvider initialUser={user}>
      <I18nProvider language="vi">
        <LoaderProvider>
          <RedirectOnAuthExpiration />
          <TopNavigationBar />
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </LoaderProvider>
      </I18nProvider>
    </AuthProvider>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="...">
        <Suspense fallback={null}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
```

- [ ] **Step 4: Repeat for the other header readers**

Run `pnpm build` and fix each "Uncached data was accessed outside of <Suspense>" error the same way: `src/app/journals/layout.tsx` (journal list provider), `src/app/journals/[id]/page.tsx` (account summary + journal meta), `src/app/accounts/page.tsx`. Do not change their data; only move the dynamic part into a Suspense-deferred component with a skeleton fallback.

- [ ] **Step 5: Verify**

Run: `pnpm build`
Expected: PASS. Then `pnpm test` and `pnpm lint` still pass.

- [ ] **Step 6: Commit**

```bash
git add next.config.ts src/app/layout.tsx src/app/journals/layout.tsx "src/app/journals/[id]/page.tsx" src/app/accounts/page.tsx
git commit -m "chore: enable cache components"
```

---

## Phase 1: ETag revalidation

### Task 1.1: Etag helper

**Files:**
- Create: `src/lib/etag.ts`
- Test: `src/lib/etag.spec.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `canonicalize(value: unknown): unknown`
  - `computeEtag(value: unknown): string` - returns `"<sha256 hex>"` (quoted).
  - `etagMatches(ifNoneMatch: string | null | undefined, etag: string): boolean`
  - `export const ETAG_VERSION = 1;`

- [ ] **Step 1: Write the failing tests**

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm test src/lib/etag.spec.ts`
Expected: FAIL - cannot find module `./etag`.

- [ ] **Step 3: Implement `src/lib/etag.ts`**

Use `createHash("sha256")` from `node:crypto`. `canonicalize` walks arrays and plain objects, sorting object keys; `computeEtag` hashes `JSON.stringify(canonicalize(value))` and wraps the hex in quotes; `etagMatches` splits the header on `,`, trims, strips a leading `W/`, and compares to the etag (or returns true for `*`).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm test src/lib/etag.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/etag.ts src/lib/etag.spec.ts
git commit -m "feat: add content-hash etag helper"
```

### Task 1.2: Repayments in the journal payload, deterministic ordering, journal-scoped transactions

**Files:**
- Modify: `src/modules/journals/application/dto/dtos.types.ts`
- Modify: `src/modules/journals/application/dto/mappers.ts`
- Modify: `src/modules/journals/infrastructure/db/repositories/journal.repository.ts:33-77`
- Test: `src/modules/journals/application/dto/mappers.spec.ts`
- Test: `src/modules/journals/infrastructure/db/repositories/journal.repository.spec.ts`

**Interfaces:**
- Consumes: `Repayment` domain (`id: RepaymentId`, `accountId: AccountId`, `amount: MoneyAmount`, `date: DateTime`, `statementPeriod: Interval`).
- Produces:
  - `export interface RepaymentDto { id: string; accountId: string; currency: string; amount: number; date: string; statementPeriodStart: string; statementPeriodEnd: string; }`
  - `JournalDetailedDto.repayments: RepaymentDto[]` (sorted by `id`); `tags` sorted by `id`, `accounts` by `accountId`, `collaborators` by `user.id`, `transactions` by `id`.

- [ ] **Step 1: Write the failing mapper test**

Extend the existing `journalWith` helper in `mappers.spec.ts` with two repayments created out of order and two tags, then:

```ts
it("includes repayments as DTOs sorted by id", () => {
  const dto = mapRichJournalToJournalDetailedDto(richJournal, [], []);
  expect(dto.repayments.map((r) => r.id)).toEqual([...dto.repayments.map((r) => r.id)].sort());
  expect(dto.repayments[0]).toEqual({
    id: "rep-1",
    accountId: "acc-1",
    currency: "USD",
    amount: 100,
    date: "2026-01-31",
    statementPeriodStart: "2026-01-01",
    statementPeriodEnd: "2026-02-01",
  });
});

it("sorts tags, accounts, collaborators and transactions by id", () => {
  const dto = mapRichJournalToJournalDetailedDto(richJournal, [], []);
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
  expect(ids(dto.tags)).toEqual([...ids(dto.tags)].sort());
  expect(dto.accounts.map((a) => a.accountId)).toEqual([...dto.accounts.map((a) => a.accountId)].sort());
  expect(ids(dto.transactions)).toEqual([...ids(dto.transactions)].sort());
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test src/modules/journals/application/dto/mappers.spec.ts`
Expected: FAIL - `repayments` is undefined.

- [ ] **Step 3: Add `RepaymentDto` and map it**

In `dtos.types.ts` add the interface and `repayments: RepaymentDto[]` to `JournalDetailedDto`. In `mappers.ts` map `journal.repayments` to DTOs (`statementPeriod.start!.toISODate()!`, `statementPeriod.end!.toISODate()!`), then sort every collection by its id right before returning.

- [ ] **Step 4: Write the failing repository test for journal-scoped transactions**

In `journal.repository.spec.ts` seed two journals with one transaction each and assert `findByIdWithTransactions(journalA)` returns only A's transaction.

- [ ] **Step 5: Run it to verify it fails**

Run: `pnpm test src/modules/journals/infrastructure/db/repositories/journal.repository.spec.ts`
Expected: FAIL - returns both transactions.

- [ ] **Step 6: Filter transactions by journal**

In `findByIdWithTransactions`, resolve the journal row first, then query transactions with `where: eq(transactions.journalId, journalId.value)` (keeping the existing limit/offset/orderBy) instead of loading every transaction.

- [ ] **Step 7: Run both suites**

Run: `pnpm test src/modules/journals/application/dto/mappers.spec.ts src/modules/journals/infrastructure/db/repositories/journal.repository.spec.ts`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/modules/journals/application/dto src/modules/journals/infrastructure/db/repositories
git commit -m "feat: include repayments in journal dto and scope transactions to the journal"
```

### Task 1.3: 304 responses on the journal API route

**Files:**
- Modify: `src/app/api/api-responses.ts`
- Modify: `src/app/api/journals/[id]/route.ts`
- Test: `src/app/api/journals/[id]/route.spec.ts`

**Interfaces:**
- Consumes: `computeEtag`, `etagMatches`, `ETAG_VERSION` from Task 1.1.
- Produces:
  - `notModified(etag: string): Response` - status 304, no body, `ETag` header.
  - `ok<T>(data?: T, options?: { etag?: string })` - sets `ETag` and `Cache-Control: no-cache` when given an etag.

- [ ] **Step 1: Write the failing route test**

Mock `provideJournalServices` to return a fixed DTO:

```ts
it("returns 200 with an ETag when no If-None-Match is sent", async () => {
  const res = await GET(req({}), ctx("journal-1"));
  expect(res.status).toBe(200);
  expect(res.headers.get("etag")).toMatch(/^"[0-9a-f]{64}"$/);
  expect(res.headers.get("cache-control")).toBe("no-cache");
});

it("returns 304 with no body when If-None-Match matches", async () => {
  const first = await GET(req({}), ctx("journal-1"));
  const etag = first.headers.get("etag")!;
  const second = await GET(req({ "if-none-match": etag }), ctx("journal-1"));
  expect(second.status).toBe(304);
  expect(await second.text()).toBe("");
});

it("returns 200 when If-None-Match does not match", async () => {
  const res = await GET(req({ "if-none-match": '"stale"' }), ctx("journal-1"));
  expect(res.status).toBe(200);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test "src/app/api/journals/[id]/route.spec.ts"`
Expected: FAIL - no `etag` header.

- [ ] **Step 3: Implement `notModified` and the etag option on `ok`**

```ts
export function notModified(etag: string) {
  return new Response(null, {
    status: 304,
    headers: { ETag: etag, "Cache-Control": "no-cache" },
  });
}
```

`ok(data, { etag })` passes `headers: etag ? { ETag: etag, "Cache-Control": "no-cache" } : undefined` to `NextResponse.json`.

- [ ] **Step 4: Compute and compare the etag in the GET handler**

```ts
const journal = await journalService.getJournalById(journalId);
const etag = computeEtag({ v: ETAG_VERSION, journal });
if (etagMatches(request.headers.get("if-none-match"), etag)) {
  return notModified(etag);
}
return ok(journal, { etag });
```

- [ ] **Step 5: Run the tests**

Run: `pnpm test "src/app/api/journals/[id]/route.spec.ts"`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/api-responses.ts "src/app/api/journals/[id]"
git commit -m "feat: return 304 for unchanged journal reads"
```

### Task 1.4: FE always revalidates with its cached etag

**Files:**
- Modify: `src/modules/journals/presentation/api/journal.api.ts:39-47`
- Modify: `src/app/journals/[id]/hooks.ts:176-228`
- Modify: `src/app/journals/[id]/content.tsx`
- Modify: `src/app/journals/[id]/page.tsx`
- Modify: `src/modules/shared/presentation/components/indexed-db.ts`
- Test: `src/app/journals/[id]/hooks.spec.ts`

**Interfaces:**
- Consumes: the 304 route from Task 1.3.
- Produces:
  - `JournalApi.getJournalById(journalId: string, etag?: string): Promise<{ notModified: true } | { journal: JournalDetailedDto; etag: string }>`
  - `useJournalData(id: string): { journal?: IndexedDbJournal; transactions: IndexedDbTransaction[]; revalidate: () => Promise<void> }`

- [ ] **Step 1: Write the failing hook tests**

Mock the api so `getJournalById` returns `{ notModified: true }` for an etag, `{ journal, etag }` for none, and assert:

```ts
it("sends the cached etag", async () => {
  // cached row has etag "e1"
  renderHook(() => useJournalData("journal-1"));
  await waitFor(() => expect(getJournalById).toHaveBeenCalledWith("journal-1", "e1"));
});

it("keeps the cache on 304", async () => {
  getJournalById.mockResolvedValue({ notModified: true });
  renderHook(() => useJournalData("journal-1"));
  await waitFor(() => expect(getJournalById).toHaveBeenCalled());
  expect(put).not.toHaveBeenCalled();
});

it("replaces journal and transactions on 200", async () => {
  getJournalById.mockResolvedValue({ journal: { id: "journal-1", transactions: [{ id: "t2" }] }, etag: "e2" });
  renderHook(() => useJournalData("journal-1"));
  await waitFor(() => expect(put).toHaveBeenCalledWith(expect.objectContaining({ id: "journal-1", etag: "e2" })));
  expect(bulkPut).toHaveBeenCalledWith([expect.objectContaining({ id: "t2", journalId: "journal-1" })]);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test "src/app/journals/[id]/hooks.spec.ts"`
Expected: FAIL - `useJournalData` takes two arguments and fetches unconditionally.

- [ ] **Step 3: Implement `getJournalById(journalId, etag?)`**

Send `headers: etag ? { "If-None-Match": etag } : undefined` and `validateStatus: (s) => s === 200 || s === 304`. On 304 return `{ notModified: true }`; otherwise return `{ journal: resp.data.data, etag: resp.headers["etag"] }`.

- [ ] **Step 4: Rewrite `useJournalData(id)`**

Wrap the sync in `useCallback` as `revalidate`: read the cached row, call the API with `local?.etag`, do nothing on 304, otherwise `journals.put({ ...journal, etag })` and replace that journal's transactions (delete by `journalId`, then `bulkPut`). Run it in a `useEffect` on `[id]` and return `{ journal, transactions, revalidate }`.

- [ ] **Step 5: Run the tests**

Run: `pnpm test "src/app/journals/[id]/hooks.spec.ts"`
Expected: PASS.

- [ ] **Step 6: Remove the etag prop from the page**

In `page.tsx` drop `getJournalMeta` and the `etag` prop; in `content.tsx` call `useJournalData(id)`. Run `pnpm lint` and `pnpm test` - both must pass.

- [ ] **Step 7: Commit**

```bash
git add "src/app/journals/[id]" src/modules/journals/presentation/api/journal.api.ts src/modules/shared/presentation/components/indexed-db.ts
git commit -m "feat: revalidate journal cache against the api etag"
```

### Task 1.5: Wire revalidation into mutations

**Files:**
- Modify: `src/app/journals/[id]/content.tsx`
- Modify: `src/app/journals/[id]/hooks.ts:354-393`
- Modify: `src/app/journals/[id]/transaction-tab.tsx`
- Test: `src/app/journals/[id]/hooks.spec.ts`

**Interfaces:**
- Consumes: `revalidate` from Task 1.4.
- Produces: `handleRefreshJournal: () => Promise<void>` that calls `router.refresh()` and `revalidate()`.

- [ ] **Step 1: Write the failing test**

```ts
it("refreshes the journal after adding a tag", async () => {
  const handleRefreshJournal = jest.fn();
  const { result } = renderHook(() => useTransactionActions({ ...baseArgs, handleRefreshJournal }));
  await act(() => result.current.handleAddTag("food"));
  expect(addTags).toHaveBeenCalledWith("journal-1", ["food"]);
  expect(handleRefreshJournal).toHaveBeenCalled();
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test "src/app/journals/[id]/hooks.spec.ts"`
Expected: FAIL if the no-op is still wired, otherwise passes - keep the test either way as the regression guard for the reported bug.

- [ ] **Step 3: Thread the combined refresh callback**

In `content.tsx`: `const handleRefreshJournal = async () => { router.refresh(); await revalidate(); };` and pass it to `TransactionTabV2`. In `transaction-tab.tsx` pass it into `useJournalActions`, replacing the `async () => {}` TODO.

- [ ] **Step 4: Run tests and lint**

Run: `pnpm test "src/app/journals/[id]" && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/journals/[id]"
git commit -m "fix: refresh journal cache after tag and account mutations"
```

---

## Phase 2: Server cache (after Phase 0)

### Task 2.1: Cached journal read

**Files:**
- Create: `src/modules/journals/infrastructure/cache/journal-cache.ts`
- Modify: `src/app/api/journals/[id]/route.ts`
- Test: `src/modules/journals/infrastructure/cache/journal-cache.spec.ts`

**Interfaces:**
- Consumes: `JournalServices.getJournalById(id)` from Task 1.3's handler wiring.
- Produces:
  - `getCachedJournalDetailed(journalId: string, userId: string): Promise<JournalDetailedDto | undefined>`
  - Tags applied: `journal:<id>`, `user:<userId>`, `account:<id>` for each account, `category:<id>` for each transaction category.

- [ ] **Step 1: Write the failing test**

Mock `next/cache` (`cacheTag`, `cacheLife`) and the service. The `"use cache: remote"` directive is inert under Jest, so the tests pin the observable behavior (tags, return value), not memoization - that is verified by `pnpm build` and a preview deploy.

```ts
it("returns undefined for a missing journal instead of throwing", async () => {
  getJournalById.mockRejectedValue({ code: 404, message: "Journal not found" });
  expect(await getCachedJournalDetailed("missing", "user-1")).toBeUndefined();
});

it("tags the entry with the journal, user, accounts and categories", async () => {
  getJournalById.mockResolvedValue({
    id: "journal-1",
    accounts: [{ accountId: "a1" }, { accountId: "a2" }],
    transactions: [{ id: "t1", categoryId: "c1" }, { id: "t2" }, { id: "t3", categoryId: "c1" }],
  });
  await getCachedJournalDetailed("journal-1", "user-1");
  expect(cacheTag).toHaveBeenCalledWith(
    "journal:journal-1", "user:user-1", "account:a1", "account:a2", "category:c1"
  );
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test src/modules/journals/infrastructure/cache/journal-cache.spec.ts`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement the cached function**

```ts
"use cache: remote";

export async function getCachedJournalDetailed(journalId: string, userId: string) {
  cacheLife({ revalidate: 60, expire: 3600 });
  const journal = await provideJournalServices().getJournalById(journalId).catch(() => undefined);
  if (!journal) return undefined;
  cacheTag(
    `journal:${journalId}`,
    `user:${userId}`,
    ...journal.accounts.map((a) => `account:${a.accountId}`),
    ...new Set(journal.transactions.flatMap((t) => (t.categoryId ? [`category:${t.categoryId}`] : [])))
  );
  return journal;
}
```

If the `"use cache: remote"` directive does not work at file level, put it inside the function; keep `cacheTag` after the data is known.

- [ ] **Step 4: Use it in the route**

Read `userId` with `getCurrentUserId(request.headers)` before the cached call, map `undefined` to a 404 response, then compute the etag and 304 check exactly as in Task 1.3.

- [ ] **Step 5: Run the test and the build**

Run: `pnpm test src/modules/journals/infrastructure/cache && pnpm build`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/journals/infrastructure/cache "src/app/api/journals/[id]/route.ts"
git commit -m "feat: cache journal reads in the runtime cache"
```

### Task 2.2: Invalidate the journal cache on every mutation

**Files:**
- Create: `src/app/api/journals/invalidate-journal-cache.ts`
- Modify: `src/app/api/journals/[id]/route.ts` (PUT if implemented, archive)
- Modify: `src/app/api/journals/[id]/transactions/route.ts`
- Modify: `src/app/api/journals/[id]/transactions/[transactionId]/route.ts`
- Modify: `src/app/api/journals/[id]/tags/route.ts`
- Modify: `src/app/api/journals/[id]/accounts/route.ts`
- Modify: `src/app/api/journals/[id]/collaborators/route.ts`
- Modify: `src/app/api/journals/[id]/repayments/route.ts`
- Modify: `src/app/api/journals/[id]/archive/route.ts`
- Modify: `src/app/api/accounts/[id]/route.ts`
- Modify: `src/app/api/journals/[id]/categories/route.ts`
- Modify: `src/app/api/me/route.ts`
- Test: `src/app/api/journals/invalidate-journal-cache.spec.ts`

**Interfaces:**
- Consumes: the tags from Task 2.1.
- Produces: `invalidateJournalCache(journalId?: string, extraTags?: string[]): void` - calls `revalidateTag(tag, { expire: 0 })` for each unique tag.

- [ ] **Step 1: Write the failing test**

Mock `next/cache`:

```ts
it("revalidates the journal tag with immediate expiry", () => {
  invalidateJournalCache("journal-1");
  expect(revalidateTag).toHaveBeenCalledWith("journal:journal-1", { expire: 0 });
});

it("revalidates extra tags without duplicates", () => {
  invalidateJournalCache(undefined, ["account:a1", "account:a1"]);
  expect(revalidateTag).toHaveBeenCalledTimes(1);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test src/app/api/journals/invalidate-journal-cache.spec.ts`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement the helper**

```ts
import { revalidateTag } from "next/cache";

export function invalidateJournalCache(journalId?: string, extraTags: string[] = []) {
  const tags = new Set([...(journalId ? [`journal:${journalId}`] : []), ...extraTags]);
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}
```

- [ ] **Step 4: Call it from every mutating handler**

After a successful service call in each listed route: `invalidateJournalCache(journalId)`; accounts `[id]` PATCH/DELETE: `invalidateJournalCache(undefined, [`account:${accountId}`])`; categories DELETE: `invalidateJournalCache(undefined, [`category:${categoryId}`])`; `me` PATCH: `invalidateJournalCache(undefined, [`user:${userId}`])`.

- [ ] **Step 5: Run tests, lint and build**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/api
git commit -m "feat: invalidate journal cache on mutations"
```

---

## Out of scope for this plan

- Replacing IndexedDB with in-memory state (discussed, not chosen).
- A stored-hash fast path (rejected for now; see the cache spec).
- Background sync or offline write queueing.
