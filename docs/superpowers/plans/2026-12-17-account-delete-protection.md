# Account delete protection and ownership Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `PATCH`/`DELETE /api/accounts/[id]` owner-only, and refuse to delete an account that is still linked to a journal or still has transactions.

**Architecture:** Ownership is checked in `AccountService` (the same pattern `getAccount` already uses: a foreign account resolves to the same response as a missing one). The "in use" check lives in the Drizzle repository, which already owns cross-table knowledge (`journalAccounts`), and runs inside the delete transaction so a concurrent link cannot slip in between the check and the delete.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Drizzle ORM/Postgres, Jest.

**Spec:** this plan's Decisions (a small change: no separate spec document; the reasoning is recorded below, per the writing-plans skill).

## Decisions

- `PATCH`/`DELETE` of an account require ownership. Missing and foreign accounts both return 404 (never 403), matching the existing `GET` so ids cannot be probed.
- Deletion is refused when the account is linked to any journal (`journal_accounts`) or referenced by any transaction. The two go together: a journal link without transactions is recoverable (unlink first), and transactions without a link are dangling data that deleting the account would orphan.
- The refusal is a domain error `accountErrors.accountInUse` (`ACC-003`) with a `journalCount` placeholder, surfaced as HTTP 409.

## Global Constraints

- pnpm only; 2-space indent, double quotes, semicolons, trailing commas in multiline literals.
- Files kebab-case; import via `@/` across areas, relative within a module.
- Domain must not import Drizzle, Next.js or React.
- `handleError` maps a numeric `code` to that HTTP status; domain `ApplicationError` codes are strings and map to 400 unless caught in the handler.
- `invalidateJournalCache` runs only after a successful mutation.
- `pnpm lint`, `pnpm test` and `pnpm build` must pass.
- Stage only the files each task names (the working tree holds other uncommitted work).

## Review Focus

- A user deletes an account they do not own - expected: 404, nothing deleted.
- A user deletes their own account that is linked to a journal - expected: 409 with a clear message, nothing deleted (the link is not silently removed).
- A user deletes their own account that has transactions but no journal link (dangling data) - expected: 409.
- A user deletes their own unlinked, unused account - expected: 204, row gone.
- A user edits an account they do not own - expected: 404, nothing changed.

---

### Task 1: Ownership on account PATCH and DELETE

**Files:**
- Modify: `src/modules/accounts/application/services/account.service.ts` (`editAccount`, `deleteAccount`)
- Modify: `src/app/api/accounts/[id]/route.ts` (PATCH, DELETE)
- Test: `src/app/api/accounts/[id]/route.spec.ts`

**Interfaces:**
- Consumes: `AccountRepository.findById(id: AccountId): Promise<Account | undefined>` and `Account.userId: UserId`.
- Produces: `editAccount(id: string, input: AccountEditInput, userId: string): Promise<void>` and `deleteAccount(id: string, userId: string): Promise<void>`, both throwing `{ code: 404, message: "Account not found" }` when the account is missing or owned by someone else.

- [ ] **Step 1: Write the failing tests**

Extend the existing route spec (it already mocks `provideAccountServices`):

```ts
it("404s when patching an account owned by someone else", async () => {
  editAccount.mockRejectedValue({ code: 404, message: "Account not found" });
  const res = await PATCH(req({ name: "x" }), ctx("other-account"));
  expect(res.status).toBe(404);
  expect(invalidateJournalCache).not.toHaveBeenCalled();
});

it("401s when deleting without a caller", async () => {
  const res = await DELETE(req({}), ctx("account-1"));
  expect(res.status).toBe(401);
  expect(deleteAccount).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm test "src/app/api/accounts/[id]/route.spec.ts"`
Expected: FAIL - the handlers do not resolve the caller.

- [ ] **Step 3: Add the ownership check in the service**

```ts
private async getOwnAccount(id: string, userId: string): Promise<Account> {
  const account = await this.accountRepository.findById(new AccountId(id));
  // Missing and foreign accounts share one response so ids cannot be probed.
  if (!account || !account.userId.equals(new UserId(userId))) {
    throw { code: 404, message: "Account not found" };
  }
  return account;
}
```

Use it at the top of `editAccount` (replacing its `if (!current) throw ...` lookup) and `deleteAccount`, both with the new trailing `userId: string` parameter.

- [ ] **Step 4: Thread the caller in the route**

In `PATCH` and `DELETE`, resolve `const userId = await getCurrentUserId(request.headers)`, return `unauthorized()` when absent, and pass `userId` to the service. Keep `invalidateJournalCache` after the successful call. Wrap `DELETE` in try/catch + `handleError` like `PATCH`.

- [ ] **Step 5: Run the tests**

Run: `pnpm test "src/app/api/accounts/[id]/route.spec.ts" && pnpm lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/modules/accounts/application/services/account.service.ts "src/app/api/accounts/[id]"
git commit -m "feat: require account ownership for updates and deletes"
```

### Task 2: Refuse to delete an account still in use

**Files:**
- Modify: `src/modules/accounts/domain/errors.ts`
- Modify: `src/modules/accounts/infrastructure/db/repositories/account.repository.ts` (`delete`)
- Modify: `src/app/api/accounts/[id]/route.ts` (DELETE maps the domain error to 409)
- Test: `src/modules/accounts/infrastructure/db/repositories/account.repository.spec.ts` (create)

**Interfaces:**
- Consumes: `journalAccounts` and `transactions` schemas (already imported cross-module in this repository for `journalAccounts`).
- Produces: `accountErrors.accountInUse` (`code: "ACC-003"`, message with a `{journalCount}` placeholder).

- [ ] **Step 1: Write the failing repository test**

Using the same dialect-SQL fake harness as the journals repository spec, assert:

```ts
it("refuses to delete an account linked to a journal", async () => {
  fakeCount = 1; // journal_accounts count
  await expect(repo.delete(new AccountId("acc-1"))).rejects.toMatchObject({ code: "ACC-003" });
  expect(fakeDeletes).toEqual([]); // nothing deleted
});

it("deletes an unlinked account", async () => {
  fakeCount = 0;
  await repo.delete(new AccountId("acc-1"));
  expect(fakeDeletes.map((d) => d.table)).toEqual(["journal_accounts", "accounts"]);
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `pnpm test src/modules/accounts/infrastructure/db/repositories/account.repository.spec.ts`
Expected: FAIL - `delete` unconditionally deletes.

- [ ] **Step 3: Add the domain error**

```ts
accountInUse: {
  code: "ACC-003",
  message: "This account is still used by {journalCount} journal(s) or has transactions. Unlink it first.",
} as ApplicationError,
```

- [ ] **Step 4: Check inside the transaction**

```ts
async delete(id: AccountId): Promise<void> {
  await this.dbInstance.transaction(async (tx) => {
    const [{ count: linkCount }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(journalAccounts)
      .where(eq(journalAccounts.accountId, id.value));
    const [{ count: txCount }] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(transactions)
      .where(eq(transactions.account, id.value));
    if (linkCount > 0 || txCount > 0) {
      throw formatError(accountErrors.accountInUse, { journalCount: linkCount });
    }
    await tx.delete(journalAccounts).where(eq(journalAccounts.accountId, id.value));
    await tx.delete(accounts).where(eq(accounts.id, id.value));
  });
}
```

Import `transactions` from `@/modules/journals/infrastructure/db/schemas` alongside the existing `journalAccounts` import, and `formatError` from `@/modules/shared/base/errors`.

- [ ] **Step 5: Map the domain error to 409 in the route**

In `DELETE`'s catch: if `(error as { code?: string }).code === "ACC-003"` return a 409 JSON envelope with the message; otherwise `handleError(error)`. Add a route test for it.

- [ ] **Step 6: Run everything**

Run: `pnpm test && pnpm lint && pnpm build`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/modules/accounts "src/app/api/accounts/[id]"
git commit -m "feat: refuse to delete accounts still in use"
```

---

## Out of scope

- UI changes (the accounts page keeps its current delete flow; it will now surface the 409).
- A typed status-error shape for `handleError`.
