# Journal access control, archive/edit/delete routes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enforce owner-or-collaborator access on journal-scoped routes (read: any member; write: `write`/`owner`), and implement the empty `PUT`/`DELETE` (journal) and `POST`/`DELETE` (archive) route stubs, with `DELETE` cascading the journal's transactions and spending categories.

**Architecture:** Access rules live in the domain-backed service layer (`JournalServices`), never in route handlers: a single guard loads the journal and checks `Journal.collaborators` for the caller's permission, returning 404 for non-members so journal existence is not leaked. Route handlers read the caller from the `X-User-ID` header, call one service method, invalidate the journal cache, and format the response.

**Tech Stack:** Next.js 16 App Router (Cache Components), TypeScript strict, Drizzle ORM/Postgres, Jest.

**Spec:** `docs/superpowers/specs/2026-12-16-journal-etag-revalidation-design.md` and `docs/superpowers/specs/2026-12-17-journal-read-server-cache-design.md` (cache tags and invalidation), plus this plan's decisions below.

## Decisions

- Access: read requires any membership (`read`, `write`, `owner`); mutations require `write` or `owner`; journal `DELETE` is owner-only.
- Non-members and non-existent journals both get `404`; a member lacking write gets `403`.
- `DELETE /api/journals/[id]` deletes the journal's transactions and spending categories in the same DB transaction as the journal and its other child rows (`journal_accounts`, `tags`, `collaborators`, `repayments`).
- Routes are API-only in this plan; no UI changes.

## Global Constraints

- pnpm only; 2-space indent, double quotes, semicolons, trailing commas in multiline literals.
- Files/folders kebab-case; classes PascalCase; import via `@/` across areas, relative within a module.
- Domain must not import Drizzle, Next.js or React; HTTP concerns stay in `src/app/api`.
- Every mutation calls `invalidateJournalCache(...)` after success.
- `pnpm lint`, `pnpm test` and `pnpm build` must pass.
- Stage only the files each task names (the working tree holds other uncommitted work).

## Review Focus

- A signed-in non-member opens someone else's journal - expected: 404, and nothing of the journal is returned or cached under their tag.
- A `read` collaborator tries to add a tag or a transaction - expected: 403, and no mutation.
- The owner deletes a journal - expected: the journal, its transactions, categories and links are gone, and other journals' data is untouched.
- Deleting a journal that has repayments / linked accounts - expected: no FK error, all child rows removed.
- A collaborator (write) archives or edits a journal - expected: allowed; a read collaborator is refused.

---

### Task 1: Access guard in the journal service

**Files:**
- Modify: `src/modules/journals/application/services/journal.service.ts`
- Test: `src/modules/journals/application/services/journal.service.spec.ts` (create)

**Interfaces:**
- Consumes: `Journal.collaborators: Map<string, Collaborator>`, `Collaborator.permission: "read" | "write" | "owner"`.
- Produces: `private async getAccessibleJournal(id: string, userId?: string, options?: { write?: boolean }): Promise<Journal>` - throws `{ code: 404 }` when the journal is missing or `userId` is not a member, `{ code: 403 }` when `write` is requested and the caller's permission is `read`. `getJournalById(id: string, userId?: string)` and `getTransactionsByJournalId(id, specs, options, userId?)` use it.

- [ ] **Step 1: Write the failing tests**

In a new `journal.service.spec.ts`, construct `JournalServices` with fake repositories (plain objects cast through `as unknown as JournalRepository`) and a `Journal.restore({...})` fixture whose collaborators are owner `owner-1` and `writer-1` (write) and `reader-1` (read). Assert:

```ts
it("returns the journal to any member", async () => {
  await expect(service.getJournalById("j1", "reader-1")).resolves.toMatchObject({ id: "j1" });
});
it("hides a journal from non-members with 404", async () => {
  await expect(service.getJournalById("j1", "stranger")).rejects.toMatchObject({ code: 404 });
});
it("refuses writes from read collaborators with 403", async () => {
  await expect(service.addTags("j1", ["x"], "reader-1")).rejects.toMatchObject({ code: 403 });
});
it("allows writes from write collaborators", async () => {
  await expect(service.addTags("j1", ["x"], "writer-1")).resolves.toBeUndefined();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm test src/modules/journals/application/services/journal.service.spec.ts`
Expected: FAIL - `getJournalById` takes no userId and no access is enforced.

- [ ] **Step 3: Implement the guard**

```ts
private async getAccessibleJournal(
  id: string,
  userId?: string,
  options: { write?: boolean } = {}
) {
  const journal = await this.journalRepository.findById(new JournalId(id));
  const collaborator = userId ? journal?.collaborators.get(userId) : undefined;
  if (!journal || !collaborator) {
    throw this.journalNotFound;
  }
  if (options.write && collaborator.permission === "read") {
    throw { code: 403, message: "You do not have write access to this journal" };
  }
  return journal;
}
```

Use it in `getJournalById(id, userId?)` and `getTransactionsByJournalId(id, specs, options, userId?)`. Add an optional trailing `userId?: string` to the mutating service methods that are journal-scoped (`addTags`, `removeTags`, `linkAccount`, `unlinkAccount`, `archiveJournal`, `unarchiveJournal`, `editJournal`, `createTransaction`, `createRepayment` via its payload's journal, `addCollaborator`, `removeCollaborator`, `deleteJournal` from Task 3, `editTransaction`/`deleteTransaction` after resolving their journal) and route them through the guard with `{ write: true }`. Keep existing callers compiling by making `userId` optional; when it is omitted the guard must still hide non-existent journals but must not enforce membership (used only by internal aggregation code - list every such caller in your report).

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm test src/modules/journals/application/services/journal.service.spec.ts && pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/journals/application/services/journal.service.ts src/modules/journals/application/services/journal.service.spec.ts
git commit -m "feat: enforce journal membership and write access in services"
```

### Task 2: Pass the caller through every journal-scoped route

**Files:**
- Modify: `src/app/api/journals/[id]/route.ts` (GET)
- Modify: `src/app/api/journals/[id]/transactions/route.ts`
- Modify: `src/app/api/journals/[id]/transactions/[transactionId]/route.ts`
- Modify: `src/app/api/journals/[id]/transactions/list/route.ts`
- Modify: `src/app/api/journals/[id]/tags/route.ts`
- Modify: `src/app/api/journals/[id]/accounts/route.ts`
- Modify: `src/app/api/journals/[id]/collaborators/route.ts`
- Modify: `src/app/api/journals/[id]/repayments/route.ts`
- Modify: `src/app/api/journals/[id]/categories/route.ts`
- Test: extend `src/app/api/journals/mutation-invalidation.spec.ts` and `src/app/api/journals/[id]/route.spec.ts`

**Interfaces:**
- Consumes: the guarded service methods from Task 1.
- Produces: every journal-scoped handler resolves `const userId = await getCurrentUserId(request.headers)` and passes it to the service; `GET` keeps its etag/304 logic on the guarded payload.

- [ ] **Step 1: Write the failing tests**

Add to the existing route specs: a GET with a non-member user returns 404 (and no ETag); a tags POST as a `read` collaborator returns 403 and does not call `addTags`' repository save; the same POST as `write` returns 201.

- [ ] **Step 2: Run them to verify they fail**

Run: `pnpm test "src/app/api/journals/[id]/route.spec.ts" src/app/api/journals/mutation-invalidation.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Thread `userId` through the handlers**

For each listed route, resolve the caller once at the top and pass it to the service call. Do not duplicate permission logic in the handler; just pass it through. For `GET`, `getCachedJournalDetailed(journalId, userId)` already keys by user - the guard inside `getJournalById` is now what returns 404 for non-members.

- [ ] **Step 4: Run tests**

Run: `pnpm test && pnpm lint`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/app/api/journals
git commit -m "feat: pass the caller through journal routes"
```

### Task 3: Implement PUT / DELETE on the journal route

**Files:**
- Modify: `src/modules/journals/domain/repositories.ts` (add `delete`)
- Modify: `src/modules/journals/infrastructure/db/repositories/journal.repository.ts`
- Modify: `src/modules/journals/application/services/journal.service.ts`
- Modify: `src/app/api/journals/[id]/route.ts`
- Test: `src/modules/journals/infrastructure/db/repositories/journal.repository.spec.ts`, `src/app/api/journals/[id]/route.spec.ts`

**Interfaces:**
- Consumes: `JournalId` value object; `journals`, `transactions`, `tags`, `collaborators`, `journalAccounts`, `repayments`, `spendingCategories` schemas.
- Produces: `JournalRepository.delete(journalId: JournalId): Promise<void>`; `JournalServices.editJournal(id, data, userId)` and `JournalServices.deleteJournal(id, userId)` (owner-only, `{ code: 403 }` for a non-owner member).

- [ ] **Step 1: Write the failing repository test**

Using the existing repository spec harness (real dialect SQL assertions), assert `delete(journal)` runs deletes for `transactions`, `spending_categories`, `repayments`, `tags`, `collaborators`, `journal_accounts` and finally `journals` for that journal id, and does not reference another journal id.

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test src/modules/journals/infrastructure/db/repositories/journal.repository.spec.ts`
Expected: FAIL - `delete` is not a function.

- [ ] **Step 3: Implement repository delete**

In one `dbInstance.transaction`, delete in child-to-parent order, each filtered by `eq(<table>.journalId, journalId.value)` (transactions and spending categories first, since transactions reference categories by `category_id`):

```ts
async delete(journalId: JournalId): Promise<void> {
  await this.dbInstance.transaction(async (tx) => {
    await tx.delete(transactions).where(eq(transactions.journalId, journalId.value));
    await tx.delete(spendingCategories).where(eq(spendingCategories.journalId, journalId.value));
    await tx.delete(repayments).where(eq(repayments.journalId, journalId.value));
    await tx.delete(tags).where(eq(tags.journalId, journalId.value));
    await tx.delete(collaborators).where(eq(collaborators.journalId, journalId.value));
    await tx.delete(journalAccounts).where(eq(journalAccounts.journalId, journalId.value));
    await tx.delete(journals).where(eq(journals.id, journalId.value));
  });
}
```

Import `spendingCategories` from `@/modules/spending-categories/infrastructure/db/schemas` (cross-module schema import is already done for `accounts` in this file; note it in the report as the same pattern).

- [ ] **Step 4: Implement the service methods and handlers**

`editJournal(id, data, userId)` = guard `{ write: true }` then the existing title/currency logic and save. `deleteJournal(id, userId)` = load, require owner (`403` otherwise), call `journalRepository.delete`.

In the route:

```ts
// PUT /journals/{id} -- update journal settings
export async function PUT(request, { params }) { /* parse body as JournalEditDto, call editJournal, invalidateJournalCache(id), return ok(...) */ }

// DELETE /journals/{id} -- delete journal
export async function DELETE(request, { params }) { /* call deleteJournal, invalidateJournalCache(id), return noContent() */ }
```

- [ ] **Step 5: Write the failing route tests**

PUT as `write` collaborator returns 200; PUT as `read` returns 403; DELETE as owner returns 204 and calls the repository delete; DELETE as write collaborator returns 403; DELETE as non-member returns 404.

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/modules/journals src/app/api/journals
git commit -m "feat: implement journal update and delete routes"
```

### Task 4: Implement the archive route

**Files:**
- Modify: `src/app/api/journals/[id]/archive/route.ts`
- Test: `src/app/api/journals/[id]/archive/route.spec.ts` (create)

**Interfaces:**
- Consumes: `JournalServices.archiveJournal(id, userId)` / `unarchiveJournal(id, userId)` from Task 1.

- [ ] **Step 1: Write the failing tests**

POST as `write` collaborator returns 200 and the journal is archived (assert `isArchived` set through the repository fake); POST as `read` returns 403; DELETE unarchives; non-member gets 404; both invalidate `journal:<id>` (mock `next/cache`).

- [ ] **Step 2: Run them to verify they fail**

Run: `pnpm test "src/app/api/journals/[id]/archive/route.spec.ts"`
Expected: FAIL - handlers return undefined.

- [ ] **Step 3: Implement**

```ts
// POST /api/journals/[id]/archive -- archive the journal
export async function POST(request, { params }) { /* journalService.archiveJournal(id, userId); invalidateJournalCache(id); return ok({ id }) */ }

// DELETE /api/journals/[id]/archive -- unarchive the journal
export async function DELETE(request, { params }) { /* same with unarchiveJournal */ }
```

Wrap in try/catch with `handleError` like sibling routes.

- [ ] **Step 4: Run everything**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/api/journals/[id]/archive"
git commit -m "feat: implement archive and unarchive routes"
```

---

## Out of scope

- UI for edit/archive/delete.
- Ownership checks on accounts `PATCH`/`DELETE` (flagged earlier, separate work).
- Reworking `handleError` so coded errors map to their own HTTP status.
