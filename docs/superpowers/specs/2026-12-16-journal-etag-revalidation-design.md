# Journal ETag revalidation

## Intent

The journal detail page caches its journal and transactions in IndexedDB and
only refetches when an etag passed down from the server page changes. The etag
is derived from `journals.updated_at`, which several write paths never bump
(tags, collaborators, title/currency edits, archive), so the cache goes stale:
adding a tag does not show up until something else touches the journal.

We want the etag to reflect **all** of a journal's data, and the frontend to
revalidate against it on every load: send the etag it already has, and if
nothing changed the API answers `304 Not Modified` with no body.

The deployment target is Vercel functions (stateless, serverless). No
assumption may be made that the same instance serves two requests, so the etag
must be derivable purely from the database state of each request.

## Goals

- A single etag over everything `GET /api/journals/{id}` returns: journal
  fields, tags, accounts, collaborators, repayments and transactions.
- `GET /api/journals/{id}` honours `If-None-Match` and answers `304` with no
  body when it matches.
- FE always revalidates on load: it sends its cached etag, keeps the cache on
  `304`, and replaces the cache on `200`.
- FE revalidates after in-page mutations (e.g. adding a tag) instead of waiting
  for a navigation.
- The journal read is served from Next's server data cache, so a revalidation
  request that has not changed does not hit the database.

## Non-goals

- No offline-first queueing or background sync; a failed request keeps showing
  cached data with the existing error toast.
- No caching of responses at the CDN: every request reaches a function.
- No change to the etag scheme for other resources.

## Anti-goals

- An etag that can miss a write because a service forgot to bump a timestamp.
- Returning `304` from a stored value that was not validated against the
  current database state.

## Approaches considered

1. **Fix `updated_at` bumping (keep timestamp etag).** Small diff, but it
   depends on every current and future write path remembering to bump, and it
   misses changes in resolved data (renamed account, renamed user) that the FE
   caches. This is the failure mode we are fixing.
2. **Content hash of the journal snapshot (chosen).** Hash the canonical form
   of the `JournalDetailedDto` that the endpoint returns. Correct by
   construction, stateless, and impossible to forget to invalidate. Cost: the
   server still reads the journal on every request (which it already does); the
   saving is the response body and the FE's cache rewrite.
3. **DB version column maintained by triggers.** Catches writes that bypass
   services, but needs trigger migrations and still misses cross-module resolved
   data, for a weaker guarantee than (2).

The user picked (2).

## On storing hashes in a database table

Also discussed: persisting the computed hash in a table. Recommendation: **not
in this change**, because the table does not make anything cheaper or safer by
itself.

- To answer `304` safely, the server must know the *current* etag. A stored
  hash is only trustworthy if every write updates it in the same transaction
  as the write, which reintroduces exactly the "someone forgets" risk of
  approach (1), plus a write on every request.
- An in-memory cache would help, but Vercel functions are stateless and
  horizontally scaled, so a process-local cache is not shared between requests
  (and is not a correctness mechanism anyway).
- The only thing worth adding later is a fast path: if a stored hash row were
  maintained by all write paths, a request could compare `If-None-Match` before
  loading transactions. That is a performance project with a correctness
  trade-off, not part of this fix.

If the etag must change when the DTO shape changes (e.g. after a deploy), fold a
code-level `ETAG_VERSION` constant into the hash input instead of a table.

## Design

### Etag computation

- New framework-agnostic helper `src/lib/etag.ts`:
  - `canonicalize(value)`: recursively sorts object keys; arrays are left in
    the order given (callers sort semantically ordered collections).
  - `computeEtag(value: unknown): string`: `sha256` of the canonical JSON,
    hex-encoded, returned as a strong entity-tag: `"<hex>"` (quoted).
  - `etagMatches(ifNoneMatch: string | null, etag: string): boolean`: handles
    `*`, weak prefix `W/`, and comma-separated lists.
- The hash input is an `ETAG_VERSION` constant plus the `JournalDetailedDto`.
- Canonical ordering: the DTO mapper must emit deterministic arrays. Sort in
  the mapper (or in a small normalizer before hashing) by stable ids:
  - tags by `id`
  - accounts by `accountId`
  - collaborators by `user.id`
  - repayments by `id`
  - transactions by `id`
  This matters because Drizzle relational reads have no `ORDER BY`.
- The route computes the etag from the DTO it is about to return, so the etag
  and the body can never disagree.

### API route

`src/app/api/journals/[id]/route.ts`:

- Load the journal (existing `journalService.getJournalById`).
- Compute the etag from the DTO.
- If `etagMatches(request.headers.get("if-none-match"), etag)` return a `304`
  with no body and headers `ETag` and `Cache-Control: no-cache`.
- Otherwise return `ok(dto)` with the same headers.
- `Cache-Control: no-cache` (store allowed, must revalidate) rather than
  `no-store`, so the browser may keep a body but always asks the function;
  it also keeps shared caches from serving stale `200`s.
- `src/app/api/api-responses.ts` gains `notModified(etag)` and `ok` gains an
  optional etag argument so response formatting stays in one place.

### Repayments in the cached payload

Repayments are currently loaded by the repository but dropped by the mapper,
and recording one (`RepaymentService.createRepayment`) only appends it to the
journal. They become part of the payload so the etag covers them:

- `RepaymentDto` in `dtos.types.ts`: `id`, `accountId`, `currency`, `amount`,
  `date` (ISO), `statementPeriodStart`, `statementPeriodEnd` (ISO dates).
- `JournalDetailedDto` gains `repayments: RepaymentDto[]`; the mapper maps and
  sorts them by `id`.
- `IndexedDbJournal` extends the DTO minus `transactions`, so it picks up
  `repayments` automatically. No Dexie version bump is needed because
  `repayments` is not indexed; rows written before the change are replaced on
  the next `200`.

### Service layer

- `getJournalMeta` and the etag it computes are removed from the page path.
  The page (`src/app/journals/[id]/page.tsx`) and `content.tsx` no longer pass
  an etag; `useJournalData` takes only the journal id.
- `getJournalById` is unchanged in shape (returns the DTO); the route hashes it.

### Frontend

- `JournalApi.getJournalById(journalId, etag?)` sends `If-None-Match` when an
  etag is given and returns `{ notModified: true }` on `304` (axios must be
  configured to accept `304` as a valid status) or `{ journal, etag }` on `200`
  (etag read from the response header).
- `useJournalData(id)`:
  - On mount, read the cached journal row; call the API with its etag (or
    without one when the cache is empty).
  - `304`: do nothing; the live query keeps rendering the cache.
  - `200`: put the journal (with the new etag) and replace that journal's
    transactions wholesale, as today.
  - Expose `revalidate()` so mutations can trigger the same flow.
- `handleRefreshJournal` does both: `router.refresh()` (keeps the
  server-computed `accountSummary` and page props fresh) and the
  `revalidate()` from `useJournalData` (updates the Dexie journal and
  transactions immediately). Today it is a no-op inside `useJournalActions`,
  so `handleAddTag` never refreshes at all. `content.tsx` owns both and
  threads the combined callback down through `TransactionTabV2`,
  `AccountTab` and `AccessTab`, which already accept it.
- Keep the existing behaviour of showing cached data with a toast when the
  request fails.

### Correctness fix folded in

`DrizzleJournalRepository.findByIdWithTransactions` currently loads *all*
transactions with no journal filter, so one journal's payload (and now its
etag) depends on every other journal, and `useJournalData` writes them into the
wrong journal's cache. It must filter transactions by `journalId`.

## Constraints

- Etag must be deterministic across processes and instances (pure function of
  the DTO; no timestamps, no random salts).
- The route runs on the Node runtime (it already uses `pg`), so `crypto` is
  available.
- Follow the module layering: HTTP matching in the route, pure hashing in
  `src/lib`.

## Tests

- `src/lib/etag.spec.ts`: same value for reordered object keys; changes when
  any nested field changes; `etagMatches` handles quoted, weak and listed
  values and `*`.
- Route spec (mocked services): `200` with `ETag` when no header, `304` with no
  body when the header matches, `200` when it does not.
- `hooks.spec.ts`: sends the cached etag; keeps the cache on `304`; replaces
  journal and transactions on `200`.
- `pnpm lint` and `pnpm test` must pass.
