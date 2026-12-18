# Journal read server cache

Next in the etag work (see `2026-12-16-journal-etag-revalidation-design.md`):
the content-hash `304` avoids sending the journal body, but the function still
loads the journal from Postgres to compute the hash. This change lets an
unchanged read be answered from Next's server data cache without touching the
database.

## Intent

On Vercel functions every request runs somewhere, possibly on a cold instance,
so we cannot keep state in memory between requests. Next's data cache is the
supported place for server-side reuse: entries are persisted per deployment
and shared by instances. We cache the journal read (the detailed DTO) by
journal id, tag it, and expire the tag on every journal mutation, so a
revalidating client gets the same hash from the cached payload and the DB is
read only when something changed.

## Goals

- `GET /api/journals/{id}` does not query the database when nothing changed:
  the cached DTO is hashed to the same etag and returns `304`.
- Cached entries are scoped per user: one user's journal payload never
  serves another user.
- Every write path for a journal (transactions, tags, accounts, collaborators,
  repayments, journal fields) invalidates that journal's cache entry.
- A stale entry can never outlive a short upper bound.

## Non-goals

- No CDN/shared-cache of responses (`s-maxage` etc.); the HTTP layer stays
  `no-cache`.
- No caching of other endpoints or pages in this change.
- No change to the etag algorithm or the FE sync.

## Anti-goals

- A cross-user data leak through a cache key.
- A cache that can serve a journal indefinitely because a tag was never
  expired.

## Approaches considered

1. **`"use cache: remote"` with `cacheLife`/`cacheTag` (chosen).** Next 16's
   stable Cache Components feature. The plain `"use cache"` directive stores
   output in an in-memory handler, which on serverless typically does not
   persist between requests, so it would not help across function instances.
   `"use cache: remote"` stores output in a remote cache handler, which Vercel
   provides as Runtime Cache, shared by all instances of a deployment.
2. **Plain `"use cache"`.** Simpler, but in-memory: on Vercel Functions each
   instance has its own memory and entries usually do not survive a request,
   so the DB read would still happen on most requests. It also informs
   prefetching and client stale times, but that is not what this change is for.
3. **`unstable_cache`.** Legacy API backed by Vercel's Data Cache; works, but
   it is explicitly unstable and Vercel docs steer Next 16 projects with
   Cache Components to `use cache: remote` instead.
4. **No server cache, stored-hash fast path instead.** Keep a hash row per
   journal maintained by writes and compare before loading. Saves the DB read
   only when the row is fresh, reintroduces "someone forgets to update it", and
   needs a migration. Rejected for now.

## Design

### Cached read

New function in the journals module's infrastructure/application boundary
(the services layer must not depend on Next APIs):

```ts
// src/modules/journals/infrastructure/cache/journal-cache.ts
"use cache: remote";

export async function getCachedJournalDetailed(
  journalId: string,
  userId: string
): Promise<JournalDetailedDto> { ... }
```

- It calls the same service method the route uses today
  (`journalService.getJournalById`) inside the cache boundary.
- `cacheTag(`journal:${journalId}`, `user:${userId}`, ...)` plus one tag per
  account and per category referenced in the payload (see Invalidation).
- `cacheLife({ revalidate: 60, expire: 3600 })` (numbers are a starting point):
  a stale entry is revalidated after a minute at most and dropped after an
  hour, so a missed `revalidateTag` costs bounded staleness, not an
  indefinitely stale journal.
- `userId` is part of the cache key because the payload contains owner email,
  collaborators and accounts: two users opening the same journal get
  separate entries even though the data is identical. This is deliberately
  conservative.
- Errors cross the cache boundary and lose custom properties (a thrown
  `journalNotFound` comes back generic), so the cached function must not be
  the place that decides `404`: it returns the DTO or `undefined` for a missing
  journal, and the route maps `undefined` to not-found.
- The route passes `getCurrentUserId(request.headers)` (read outside the cached
  scope) and hashes the returned DTO exactly as designed in the etag spec, so
  etag and body still cannot disagree.

### Invalidation

- `revalidateTag(`journal:${journalId}`)` after every mutation in the route
  handlers (or in a thin wrapper the handlers call): transaction create/edit/
  delete, tag add/remove, account link/unlink, collaborator add/remove,
  repayment creation, journal edit/archive.
- To avoid sprinkling it across handlers, the journals module exposes a small
  Next-aware helper (e.g. `invalidateJournalCache(journalId, { accountIds,
  categoryIds })`) in the route delivery layer, called next to each service
  call that mutates a journal. Use immediate expiry:
  `revalidateTag(tag, { expire: 0 })`. Plain `revalidateTag(tag)` only marks
  the entry stale, so the next read can still return the old payload.
- Cross-module writes that change data embedded in the journal payload also
  invalidate it. The cached function tags the entry with `account:<id>` for
  every account and `category:<id>` for every category in the payload, so the
  accounts and spending-categories routes can revalidate the tag they already
  know without looking up affected journals. Routes covered:
  - accounts: edit, delete (the journal's account display name, type, owner)
  - spending categories: edit, delete
  - user profile (owner/collaborator names, emails): tag `user:<id>` and
    revalidate it from the profile update route
- Tests for the service layer do not call it; the cache boundary stays outside
  domain/application code.

### Notes on Vercel

- Vercel provides the Runtime Cache handler for `use cache: remote`
  automatically; no extra configuration. Entries are regional, isolated per
  environment (production vs preview), persisting across deployments until
  invalidated or evicted (LRU).
- Tag revalidation propagates to all regions within a few hundred milliseconds.
- Vercel rate-limits on-demand revalidation calls (e.g. 50/s on Hobby); excess
  calls are rejected with a `429` that the code cannot observe, so the
  invalidation helper should not fan out one call per tag per request.
- It is not a correctness mechanism: the HTTP `304` is still decided by the
  hash of whatever payload we serve, and the short `expire` bounds staleness.

## Constraints

- `"use cache: remote"` requires `cacheComponents: true` in `next.config.ts`.
  Enabling it is a migration, not a config flip: the build fails on
  `export const dynamic = "force-dynamic"` in `src/app/layout.tsx`, and
  header-reading server components (`/_not-found`, `/journals`, `/accounts`,
  `/journals/[id]`) must be wrapped in `<Suspense>` boundaries. Verify with
  `pnpm build` and a preview deploy.
- Cached functions must only receive serializable arguments (strings here).

## Tests

- Unit test the cache helper's tag names and that a second call for the same
  id/user does not call the loader (mock the loader).
- Route test: matching `If-None-Match` returns `304` and the service is called
  at most once across two requests in the same test via the cache mock.
- Verify `revalidateTag` is called by each mutating handler (jest mock of
  `next/cache`).
- `pnpm build` must succeed with the cache enabled.
