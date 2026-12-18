# Card Spending History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a per-card spending history page (`/accounts/[id]`) with monthly summary on top and cross-journal transaction list below, reachable from an accounts page split into active accounts and a collapsed expandable inactive section, with expiry enforced as a computed status.

**Architecture:** A computed `Account.getStatus()` (`active | inactive | expired`) in the accounts domain is exposed through accounts DTOs and the journals `AccountResolver` contract. Journals gains a cross-journal, access-scoped `getTransactionsByAccount` use case. The reports `monthly_account_reports` SQL view is fixed to aggregate per account + currency + statement period (one migration). The detail page composes the three services server-side; the accounts page splits client-side using a new shadcn Collapsible.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript strict, Drizzle ORM (PostgreSQL), Luxon, shadcn/ui (new-york), Radix, Jest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-18-card-spending-history-design.md`

## Global Constraints

- Use **pnpm** only (`pnpm test`, `pnpm lint`, `pnpm drizzle:generate`, `pnpm drizzle:up`). Never add npm/yarn lockfiles.
- Domain/application layers must not import Drizzle, Next.js or React. Cross-context access goes through `application/contracts` ports or exported repositories only.
- Every user-visible string goes through a labels file with both `en` and `vi` values (`Record<Language, XLabels>`).
- Reuse existing UI: shadcn primitives in `src/components/ui/*`, reports `MonthlyUsage` and `PaymentDueRow`, `Card`/`Badge`/`Button`/`Separator`. Add only the shadcn Collapsible primitive via the shadcn convention (no hand-rolled toggle).
- TypeScript strict; no `any`; 2-space indent, double quotes, semicolons, trailing commas in multiline literals.
- Dates are Luxon `DateTime` in UTC (`DateTime.utc()`, `DateTime.fromJSDate(d, { zone: "utc" })`). Identifiers are classes (`AccountId`, `UserId`, `JournalId`), read with `.value`.
- One DB change: `monthly_account_reports` view fix. Keep `src/modules/reports/infrastructure/db/schemas.ts` and the generated migration in sync; commit SQL + `meta/` together; never edit an applied migration.
- Add or update a spec for every behaviour change; run `pnpm lint && pnpm test` before claiming any task done.
- Dynamic route params are async (`params: Promise<{ id: string }>`).
- Git: `git add` only the files named in the task (do NOT `git add -A`; the untracked `transactions.csv` at repo root must never be committed). Conventional commit subjects (`feat: ...`, `fix: ...`).

## Review Focus

Five input classes / failure modes the spec implies but that no single task's happy path exercises:

1. **Expiration boundary:** a credit card must remain usable through the last moment of its expiration month (expiration is stored end-of-month) and become expired only from the next day. Pinned by Task 1's boundary tests.
2. **Status precedence:** a card that is both deactivated and past expiration reports `inactive`, not `expired`, and shows the Inactive badge. Pinned by Task 1 and Task 8.
3. **Cross-journal and cross-currency summary:** the fixed view yields one row per account + currency + statement period (no per-journal duplication) and never sums amounts across different journal currencies. Pinned by Task 6's view-SQL test.
4. **Existing selection of an unusable card:** the transaction form hides expired/inactive accounts for new selections but must still show the account already attached to the transaction being edited, and the server must reject new transactions on expired accounts even if the client is bypassed. Pinned by Task 3 and Task 4.
5. **Access scoping and empty/forbidden history:** the transaction list excludes journals the viewer is not a member of; a card with no history renders empty states instead of crashing; a foreign/missing account id never renders the detail page. Pinned by Task 5, Task 7 (service + content tests).

---

### Task 1: Account effective status in the accounts domain

**Files:**
- Modify: `src/modules/accounts/domain/account.ts`
- Create: `src/modules/accounts/domain/account.spec.ts`

**Interfaces:**
- Consumes: existing `Account` factories (`cash`, `debit`, `credit`, `loan`), `deactivate()`, `CreditAccountData.expiration`.
- Produces: `export type AccountStatus = "active" | "inactive" | "expired";` and `Account.getStatus(now: DateTime = DateTime.utc()): AccountStatus`.

- [ ] **Step 1: Write the failing domain spec**

Create `src/modules/accounts/domain/account.spec.ts`:

```ts
import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { DateTime } from "luxon";
import { Account } from "./account";

const userId = new UserId("user-1");

function creditCard(expiration: DateTime) {
  return Account.credit(
    "Visa",
    "Bank",
    "1234",
    15,
    30,
    expiration,
    userId,
    undefined,
    new AccountId("acc-1")
  );
}

describe("Account.getStatus", () => {
  it("returns active for an active cash account", () => {
    expect(Account.cash("Wallet", userId).getStatus()).toBe("active");
  });

  it("returns inactive for a deactivated account", () => {
    const account = Account.cash("Wallet", userId);
    account.deactivate();
    expect(account.getStatus()).toBe("inactive");
  });

  it("keeps a credit card active through the end of its expiration month", () => {
    const card = creditCard(DateTime.utc(2026, 5, 1));
    expect(card.getStatus(DateTime.utc(2026, 5, 31, 23, 59))).toBe("active");
  });

  it("returns expired for a credit card after its expiration month", () => {
    const card = creditCard(DateTime.utc(2026, 5, 1));
    expect(card.getStatus(DateTime.utc(2026, 6, 1))).toBe("expired");
  });

  it("reports a deactivated expired card as inactive", () => {
    const card = creditCard(DateTime.utc(2020, 1, 1));
    card.deactivate();
    expect(card.getStatus(DateTime.utc(2026, 12, 18))).toBe("inactive");
  });

  it("never expires non-credit accounts", () => {
    const debit = Account.debit("Debit", "Bank", "5678", userId);
    expect(debit.getStatus(DateTime.utc(2099, 1, 1))).toBe("active");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/accounts/domain/account.spec.ts`
Expected: FAIL — `account.getStatus is not a function`.

- [ ] **Step 3: Implement `AccountStatus` and `Account.getStatus`**

In `src/modules/accounts/domain/account.ts` add:

```ts
export type AccountStatus = "active" | "inactive" | "expired";
```

and on `Account`:

```ts
getStatus(now: DateTime = DateTime.utc()): AccountStatus {
  if (!this._isActive) {
    return "inactive";
  }
  if (this.type === AccountType.CREDIT) {
    const { expiration } = this.data as CreditAccountData;
    if (now > expiration) {
      return "expired";
    }
  }
  return "active";
}
```

(`_isActive` deactivated takes precedence over expiry; `expiration` is already stored end-of-month by the `credit` factory.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- src/modules/accounts/domain/account.spec.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/modules/accounts/domain/account.ts src/modules/accounts/domain/account.spec.ts
git commit -m "feat(accounts): add computed account status with card expiry"
```

---

### Task 2: Expose status on the accounts basic DTO

**Files:**
- Modify: `src/modules/accounts/application/dto/dtos.types.ts`
- Modify: `src/modules/accounts/application/dto/mappers.ts`
- Create: `src/modules/accounts/application/dto/mappers.spec.ts`
- Modify fixtures: `src/app/accounts/content.spec.tsx` (line 25 fixture), `src/app/journals/[id]/account-dialogs.spec.tsx` (line 17 fixture), `src/modules/accounts/application/dto/samples.ts`

**Interfaces:**
- Consumes: `Account.getStatus()` (Task 1), `AccountStatus` from `src/modules/accounts/domain/account.ts`.
- Produces: `AccountBasicDto` gains `status: AccountStatus`; `mapAccountToBasicDto` populates it (and `mapAccountToDetailedDto` inherits via spread).

- [ ] **Step 1: Write the failing mapper test**

Create `src/modules/accounts/application/dto/mappers.spec.ts`:

```ts
import { AccountId, UserId } from "@/modules/shared/domain/identifiers";
import { Email } from "@/modules/shared/domain/value-objects";
import { DateTime } from "luxon";
import { Account } from "../../domain/account";
import { mapAccountToBasicDto } from "./mappers";

const user = {
  id: new UserId("user-1"),
  email: Email.from("user@example.com"),
  firstName: "A",
  lastName: "B",
};

describe("mapAccountToBasicDto", () => {
  it("exposes the computed status", () => {
    const expired = Account.credit(
      "Visa",
      "Bank",
      "1234",
      15,
      30,
      DateTime.utc(2020, 1, 1),
      new UserId("user-1"),
      undefined,
      new AccountId("acc-1")
    );
    expect(mapAccountToBasicDto(expired, user).status).toBe("expired");
  });

  it("exposes active for a usable account", () => {
    const cash = Account.cash("Wallet", new UserId("user-1"));
    expect(mapAccountToBasicDto(cash, user).status).toBe("active");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/accounts/application/dto/mappers.spec.ts`
Expected: FAIL — `status` is `undefined` (property absent).

- [ ] **Step 3: Add `status` to the DTO and mapper**

- `src/modules/accounts/application/dto/dtos.types.ts`: import `AccountStatus` from `../../domain/account`; add `status: AccountStatus;` to `AccountBasicDto` (keep `isActive`).
- `src/modules/accounts/application/dto/mappers.ts`: in `mapAccountToBasicDto` add `status: account.getStatus(),` next to `isActive`.
- Update fixtures that are cast `as AccountBasicDto` / `as AccountDetailedDto` so they stay truthful: add `status: "active"` to the `account` fixture in `src/app/accounts/content.spec.tsx`, the `linkable[0]` fixture in `src/app/journals/[id]/account-dialogs.spec.tsx`, and all four entries in `src/modules/accounts/application/dto/samples.ts`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test -- src/modules/accounts src/app/accounts/content.spec.tsx "src/app/journals/[id]/account-dialogs.spec.tsx"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/accounts/application/dto/dtos.types.ts src/modules/accounts/application/dto/mappers.ts src/modules/accounts/application/dto/mappers.spec.ts src/app/accounts/content.spec.tsx "src/app/journals/[id]/account-dialogs.spec.tsx" src/modules/accounts/application/dto/samples.ts
git commit -m "feat(accounts): expose computed status on account DTOs"
```

---

### Task 3: Thread status through journals contracts and the transaction picker

**Files:**
- Modify: `src/modules/journals/application/contracts/account-resolver.ts`
- Modify: `src/modules/journals/infrastructure/external/account-resolver.ts`
- Modify: `src/modules/journals/application/dto/dtos.types.ts` (`JournalAccountBasicDto`)
- Modify: `src/modules/journals/application/dto/mappers.ts` (`mapRichJournalToJournalDetailedDto` accounts block)
- Modify: `src/app/journals/[id]/transaction-tab.tsx` (selectableAccounts mapping ~line 126)
- Modify: `src/modules/journals/presentation/components/transaction/transaction-form.tsx` (`AccountSelectProps`, filter ~line 331, suffix rendering)
- Modify: `src/modules/journals/presentation/components/transaction/labels.ts`
- Modify: `src/modules/journals/presentation/components/transaction/transaction-form.spec.tsx`

**Interfaces:**
- Consumes: `account.getStatus()`, `AccountBasicDto.status` (Task 2), journals `AccountRepository` via `DrizzleJournalAccountResolver`.
- Produces: contract `AccountBasic` gains `status: "active" | "inactive" | "expired"` and `userId: UserId`; `JournalAccountBasicDto` gains `status: "active" | "inactive" | "expired"`; `AccountSelectProps` becomes `{ accountId: string; name: string; status: "active" | "inactive" | "expired" }` (`isActive` removed); transaction labels gain `inactiveAccountSuffix` and `expiredAccountSuffix`.

- [ ] **Step 1: Update the existing form fixture and write failing picker tests**

In `src/modules/journals/presentation/components/transaction/transaction-form.spec.tsx`:
- change `baseProps.accounts` fixture to `{ user1: [{ accountId: "acc1", name: "Cash", status: "active" }] }`.
- add a new `describe("TransactionForm account picker", ...)`:

```tsx
const pickerAccounts = {
  user1: [
    { accountId: "acc1", name: "Cash", status: "active" as const },
    { accountId: "acc2", name: "Old Visa", status: "expired" as const },
    { accountId: "acc3", name: "Gym Card", status: "inactive" as const },
  ],
};

it("hides expired and inactive accounts for new transactions", async () => {
  render(<TransactionForm {...baseProps} accounts={pickerAccounts} />);
  fireEvent.click(await screen.findByRole("combobox", { name: "Account" }));
  expect(await screen.findByRole("option", { name: "Cash" })).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: /Old Visa/ })).toBeNull();
  expect(screen.queryByRole("option", { name: /Gym Card/ })).toBeNull();
});

it("keeps the transaction's own expired account visible while editing", async () => {
  render(
    <TransactionForm
      {...baseProps}
      accounts={pickerAccounts}
      transaction={{
        id: "tx1",
        title: "Old lunch",
        amount: 50000,
        date: "2025-01-05",
        paidBy: "user1",
        accountId: "acc2",
        tags: [],
        type: "EXPENSE",
        status: "APPROVED",
        notes: "",
        categoryId: undefined,
      }}
    />
  );
  fireEvent.click(await screen.findByRole("combobox", { name: "Account" }));
  expect(
    await screen.findByRole("option", { name: "Old Visa (expired)" })
  ).toBeInTheDocument();
  expect(screen.queryByRole("option", { name: /Gym Card/ })).toBeNull();
});
```

(If the combobox accessible name is not resolvable in this Radix/jsdom setup, select it with `screen.getAllByRole("combobox")` — the account field is the second combobox.)

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/journals/presentation/components/transaction/transaction-form.spec.tsx`
Expected: FAIL — expired account is not filtered / `(expired)` suffix missing (and TS errors on `status` until Step 3).

- [ ] **Step 3: Implement the contract, DTO, mapper, and picker changes**

- `src/modules/journals/application/contracts/account-resolver.ts`: import `UserId` from `@/modules/shared/domain/identifiers`; add to `AccountBasic`:
  ```ts
  status: "active" | "inactive" | "expired";
  userId: UserId;
  ```
- `src/modules/journals/infrastructure/external/account-resolver.ts`: in both `resolveOne` and `resolveMany` return objects add `status: account.getStatus(),` and `userId: account.userId,`.
- `src/modules/journals/application/dto/dtos.types.ts`: add `status: "active" | "inactive" | "expired";` to `JournalAccountBasicDto`.
- `src/modules/journals/application/dto/mappers.ts`: in `mapRichJournalToJournalDetailedDto` accounts item add `status: resolvedAccount.status,` (keep `isActive`).
- `src/app/journals/[id]/transaction-tab.tsx`: simplify the `selectableAccounts` map to read status directly from the DTO:
  `journal?.accounts.map(({ ownerId, displayName, accountId, status }) => ({ name: displayName, accountId, status, ownerId }))` (drop the redundant `.find(...isActive)` lookup).
- `src/modules/journals/presentation/components/transaction/transaction-form.tsx`:
  - `AccountSelectProps { accountId: string; name: string; status: "active" | "inactive" | "expired"; }`
  - filter: `.filter(({ accountId, status }) => status === "active" || transaction?.accountId === accountId)`
  - render option label: instead of `{name} {!isActive ? "(inactive)" : ""}`, show `{name}` plus, when `status !== "active"`, a space and `status === "expired" ? labels.expiredAccountSuffix : labels.inactiveAccountSuffix`.
- `src/modules/journals/presentation/components/transaction/labels.ts`: add to `TransactionLabels` and both `en`/`vi` objects:
  - en: `inactiveAccountSuffix: "(inactive)"`, `expiredAccountSuffix: "(expired)"`
  - vi: `inactiveAccountSuffix: "(không hoạt động)"`, `expiredAccountSuffix: "(hết hạn)"`

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test -- src/modules/journals/presentation/components/transaction/transaction-form.spec.tsx`
Expected: PASS (all existing + 2 new tests).

- [ ] **Step 5: Commit**

```bash
git add src/modules/journals/application/contracts/account-resolver.ts src/modules/journals/infrastructure/external/account-resolver.ts src/modules/journals/application/dto/dtos.types.ts src/modules/journals/application/dto/mappers.ts "src/app/journals/[id]/transaction-tab.tsx" src/modules/journals/presentation/components/transaction/transaction-form.tsx src/modules/journals/presentation/components/transaction/labels.ts src/modules/journals/presentation/components/transaction/transaction-form.spec.tsx
git commit -m "feat(journals): enforce computed account status in resolver and picker"
```

---

### Task 4: Journal service guards — expired accounts, link ownership, unlink repayments

**Files:**
- Modify: `src/modules/journals/domain/errors.ts`
- Modify: `src/modules/journals/application/services/journal.service.ts`
- Modify: `src/modules/journals/application/services/journal.service.spec.ts`

**Interfaces:**
- Consumes: `AccountBasic.status` and `AccountBasic.userId` (Task 3); `Journal.repayments` (getter of `Repayment` with `accountId: AccountId`); `JournalAccountResolver.resolveOne`.
- Produces: `journalErrors.accountNotOwned` (`code: "TX-008"`); `linkAccount` refuses foreign/missing accounts; `unlinkAccount` refuses when repayments reference the account; `ensureAccountCanBeSelected` rejects any `status !== "active"`.

- [ ] **Step 1: Write the failing service tests**

Add to `src/modules/journals/application/services/journal.service.spec.ts` (import `Repayment` from `../../domain/repayments`, `Interval` from `luxon`, `JournalAccount` from `../../domain/account`; reuse the existing `makeJournal`/`makeTransaction` helpers).

**Setup note:** the mock repositories and `beforeEach` currently live inside the `JournalServices access guard` describe. Hoist the mock declarations, the `beforeEach` block (keep the `journal`/`transaction`/`service` variables at module scope so every describe resets them), and a `makeService()` helper to module scope so both the existing describe and these new describes share them. No existing test bodies change.

Use this helper inside the new describes (a linked account, optionally with repayments):

```ts
const accountBasic = (overrides: Record<string, unknown> = {}) => ({
  id: new AccountId("a1"),
  displayName: "Visa (**** 1234)",
  type: "credit",
  statementDay: 15,
  isActive: true,
  status: "active",
  userId: new UserId("owner-1"),
  ...overrides,
});

function journalWithAccount(repayments: Repayment[] = []) {
  const base = makeJournal();
  return Journal.restore({
    id: base.id,
    ownerId: base.ownerId,
    ownerEmail: base.ownerEmail,
    title: base.title,
    currency: base.currency,
    repayments,
    tags: new Map(),
    accounts: new Map([
      ["a1", new JournalAccount(new AccountId("a1"), new UserId("owner-1"))],
    ]),
    collaborators: new Map(base.collaborators),
    requiresApproval: base.requiresApproval,
    isArchived: base.isArchived,
    createdAt: base.createdAt,
    updatedAt: base.updatedAt,
  });
}
```

New tests:
1. `createTransaction rejects an expired account` — `accountResolver.resolveOne.mockResolvedValue(accountBasic({ status: "expired" }))`; call `service.createTransaction("j1", { journalId: "j1", title: "Lunch", amount: 5, date: "2026-12-01", account: "a1", type: "EXPENSE", paidBy: "owner-1" }, "owner-1")`; expect rejection matching `{ code: 400 }` and `transactionRepository.save` not called.
2. `linkAccount refuses an account owned by someone else` — journal without account; `resolveOne` returns `accountBasic({ userId: new UserId("someone-else") })`; `service.linkAccount({ id: "j1", accountId: "a1", ownerId: "owner-1" }, "owner-1")` rejects with `{ code: "TX-008" }`; `journalRepository.save` not called; journal does not have account `a1`.
3. `linkAccount links the caller's own account` — `resolveOne` returns `accountBasic()`; resolves; save called; journal has account `a1`.
4. `unlinkAccount refuses an account used by transactions` — `findById` returns `journalWithAccount()`; `findByIdWithTransactions` returns `new RichJournal(journal, [makeTransaction()])`; `service.unlinkAccount("j1", "a1", "owner-1")` rejects `{ code: "TX-006" }`; save not called; journal still has account `a1`.
5. `unlinkAccount refuses an account that has repayments` — `journalWithAccount([Repayment.restore({ id: "r1", date: DateTime.utc(), accountId: "a1", journalId: "j1", statementPeriod: Interval.fromDateTimes(DateTime.utc(2026, 11, 1), DateTime.utc(2026, 11, 30)), amount: 10, currency: "USD" })])`; `findByIdWithTransactions` returns `new RichJournal(journal, [])`; rejects `{ code: "TX-006" }`; save not called; still linked.
6. `unlinkAccount removes a card with no transactions or repayments` — same as 5 without repayment; resolves; save called; journal no longer has account `a1`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/journals/application/services/journal.service.spec.ts`
Expected: FAIL — expired account is accepted, foreign account links, repayment unlink is allowed.

- [ ] **Step 3: Implement the guards**

- `src/modules/journals/domain/errors.ts`: add
  ```ts
  accountNotOwned: {
    code: "TX-008",
    message: "You can only link your own accounts",
  },
  ```
  and update `accountAlreadyInUse.message` to `"Account is already in use in some transactions or repayments"`.
- `ensureAccountCanBeSelected` in `journal.service.ts`: replace the `!account.isActive` condition with `if (account.status !== "active")` and keep the 400 rejection (`{ code: 400, message: "Cannot select an inactive or expired account" }`).
- `linkAccount`: after `getAccessibleJournal`, resolve the account and check ownership before `journal.linkAccount`:
  ```ts
  const account = await this.accountResolver.resolveOne(new AccountId(accountId));
  if (!account) {
    throw journalErrors.accountNotFound;
  }
  if (account.userId.value !== ownerId) {
    throw journalErrors.accountNotOwned;
  }
  ```
- `unlinkAccount`: extend the refusal condition:
  ```ts
  if (
    richJournal.transactions.some((t) => t.account.value === accountId) ||
    journal.repayments.some((r) => r.accountId.value === accountId)
  ) {
    throw journalErrors.accountAlreadyInUse;
  }
  ```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- src/modules/journals/application/services/journal.service.spec.ts`
Expected: PASS (existing + 6 new tests).

- [ ] **Step 5: Commit**

```bash
git add src/modules/journals/domain/errors.ts src/modules/journals/application/services/journal.service.ts src/modules/journals/application/services/journal.service.spec.ts
git commit -m "fix(journals): guard expired links, link ownership and repayment unlinks"
```

---

### Task 5: Cross-journal transaction listing for a card

**Files:**
- Modify: `src/modules/journals/application/dto/dtos.types.ts` (add `AccountTransactionDto`)
- Modify: `src/modules/journals/application/services/journal.service.ts`
- Modify: `src/modules/journals/application/services/journal.service.spec.ts`

**Interfaces:**
- Consumes: `JournalRepository.findByUser(userId: UserId): Promise<Journal[]>`; `Journal.hasAccount(accountId: AccountId)`; `TransactionRepository.findBy(journalId, specs, options)`; `mapTransactionToDetailedDto`.
- Produces:
  ```ts
  export interface AccountTransactionDto extends TransactionDetailedDto {
    currency: string;
  }
  ```
  and `JournalServices.getTransactionsByAccount(userId: string, accountId: string): Promise<AccountTransactionDto[]>`.

- [ ] **Step 1: Write the failing service tests**

Add to `journal.service.spec.ts` a `describe("JournalServices.getTransactionsByAccount", ...)`:

- Setup: build two accessible journals `j1`, `j2` (via `Journal.restore` with `accounts: new Map([["a1", new JournalAccount(new AccountId("a1"), new UserId("owner-1"))]])`) and one journal `j3` not linking `a1`. Set `journalRepository.findByUser.mockResolvedValue([j1, j2, j3])`. Mock `transactionRepository.findBy` to return `[txJan]` for `j1`, `[txFeb]` for `j2` (transactions with `account: new AccountId("a1")`, dates `DateTime.utc(2026,1,15)` and `DateTime.utc(2026,2,10)`, ids `"t1"` and `"t2"`), and fail/empty otherwise.
- Assert `service.getTransactionsByAccount("owner-1", "a1")` resolves to `[txFebDto, txJanDto]` ordered newest-first, each with `currency: journal.currency` (use distinct currencies in setup if convenient, e.g. `"USD"`).
- Assert `journalRepository.findByUser` called with `new UserId("owner-1")`.
- Assert `transactionRepository.findBy` was called only for `j1` and `j2` — check `transactionRepository.findBy.mock.calls.map(([journalId]) => journalId.value)` equals `["j1", "j2"]` (never `"j3"`), and each call's specs/options are `{ accountIds: [new AccountId("a1")] }` and `{ orderBy: "date", orderDesc: true }`.
- Second test: `returns an empty list when no accessible journal links the account` — `findByUser` returns `[j3]`; expect `[]` and `findBy` not called.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/journals/application/services/journal.service.spec.ts`
Expected: FAIL — `getTransactionsByAccount is not a function`.

- [ ] **Step 3: Implement the DTO and the use case**

- Add `AccountTransactionDto` to `src/modules/journals/application/dto/dtos.types.ts` (below `TransactionDetailedDto`).
- In `JournalServices` add:
  ```ts
  async getTransactionsByAccount(
    userId: string,
    accountId: string
  ): Promise<AccountTransactionDto[]> {
    const journals = await this.journalRepository.findByUser(new UserId(userId));
    const cardId = new AccountId(accountId);
    const linked = journals.filter((journal) => journal.hasAccount(cardId));
    const grouped = await Promise.all(
      linked.map(async (journal) =>
        (
          await this.transactionRepository.findBy(
            journal.id,
            { accountIds: [cardId] },
            { orderBy: "date", orderDesc: true }
          )
        ).map((transaction) => ({
          ...mapTransactionToDetailedDto(transaction),
          currency: journal.currency,
        }))
      )
    );
    return grouped
      .flat()
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
      );
  }
  ```
  (Access scoping comes from `findByUser`, which returns only journals the user owns or collaborates on. ISO `yyyy-MM-dd` date strings sort descending lexicographically; ties break by Snowflake id desc.)

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test -- src/modules/journals/application/services/journal.service.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/journals/application/dto/dtos.types.ts src/modules/journals/application/services/journal.service.ts src/modules/journals/application/services/journal.service.spec.ts
git commit -m "feat(journals): list a card's transactions across accessible journals"
```

---

### Task 6: Fix the `monthly_account_reports` view (one migration)

**Files:**
- Modify: `src/modules/reports/infrastructure/db/schemas.ts`
- Modify: `src/modules/reports/domain/account-report.ts`
- Modify: `src/modules/reports/infrastructure/db/mappers.ts`
- Modify: `src/modules/reports/application/services/account-report.service.spec.ts`
- Create: `src/modules/reports/infrastructure/db/schemas.spec.ts`
- Create (generated): `src/db/migrations/0016_*.sql` and `src/db/migrations/meta/0016_snapshot.json`, updated `meta/_journal.json`

**Interfaces:**
- Consumes: existing view SQL; `DrizzleAccountReportRepository` selects all columns of the view; `mapToMonthlyAccountReport`.
- Produces: view columns `account_id, account_type, user_id, currency, due_date, statement_start_date, statement_end_date, total_amount, limit, repayment_status` (no `journal_id`, no `transaction_type`); `MonthlyAccountReport` constructor `(accountId: AccountId, amount: MoneyAmount, period: Interval, repaymentStatus: boolean, dueDate?: DateTime, limit?: MoneyAmount)`; `DrizzleAccountReportRepository` and `ReportServices.getMonthlyAccountSummary` signatures unchanged.

- [ ] **Step 1: Write the failing view-shape spec**

Create `src/modules/reports/infrastructure/db/schemas.spec.ts`:

```ts
import { getViewConfig, PgDialect } from "drizzle-orm/pg-core";
import { monthlyAccountReports } from "./schemas";

function viewSql(): string {
  const { query } = getViewConfig(monthlyAccountReports);
  return new PgDialect().sqlToQuery(query).sql;
}

describe("monthly_account_reports view", () => {
  it("does not join or group by journals linked to the account", () => {
    const sql = viewSql();
    expect(sql).not.toContain("journal_accounts");
    expect(sql).not.toMatch(/AS\s+"?journal_id/i);
    expect(sql).not.toMatch(/AS\s+"?transaction_type/i);
  });

  it("groups per account, currency and statement period", () => {
    const sql = viewSql();
    const groupBy = sql.slice(sql.lastIndexOf("GROUP BY"));
    expect(groupBy).not.toContain("journal_id");
    expect(groupBy).not.toContain("t.type");
    expect(groupBy).toContain("currency");
  });

  it("derives currency from the transaction's journal", () => {
    expect(viewSql()).toMatch(/JOIN\s+"?journals"?\s+j\s+ON\s+j\.id\s*=\s*t\.journal_id/i);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test -- src/modules/reports/infrastructure/db/schemas.spec.ts`
Expected: FAIL — SQL contains `journal_accounts`, `AS journal_id`, `GROUP BY ... ja.journal_id, t.type`.

- [ ] **Step 3: Rewrite the view definition and domain/mapper**

In `src/modules/reports/infrastructure/db/schemas.ts`:
- In `.view("monthly_account_reports", { ... })` remove `transactionType` and `journalId` fields (keep all other columns).
- In `.as(sql\`...\`)`:
  - remove the `t.type AS "transaction_type"` and `ja.journal_id AS journal_id` projections;
  - replace the `FROM ... LEFT JOIN journal_accounts ... LEFT JOIN journals ... LEFT JOIN transactions ...` with:
    ```sql
    FROM
      accounts a
      JOIN transactions t ON t.account = a.id
      JOIN journals j ON j.id = t.journal_id
      LEFT JOIN repayments r ON r.account_id = a.id
        AND r.statement_period_start = <unchanged statement_start CASE>
    ```
  - keep the `due_date`, `statement_start_date`, `statement_end_date`, `total_amount`, `limit`, `repayment_status` expressions **unchanged** (copy them verbatim);
  - `GROUP BY a.id, a.type, a.user_id, j.currency, statement_start_date, statement_end_date, due_date`;
  - delete the `HAVING` clause (inner joins already require transactions and a journal currency).

In `src/modules/reports/domain/account-report.ts`: remove `journalId` from the constructor and drop the now-unused `JournalId` import.

In `src/modules/reports/infrastructure/db/mappers.ts`: drop `result.journalId` from `new MonthlyAccountReport(...)` and remove the `JournalId` import.

In `src/modules/reports/application/services/account-report.service.spec.ts`: update `reportFor` to the new constructor (`new MonthlyAccountReport(accountId, { amount: 100000, currency: "VND" }, period, false, period.end!.plus({ days: 5 }))`) and remove the `JournalId` import.

- [ ] **Step 4: Generate and apply the migration, then run tests**

Run: `pnpm drizzle:generate --name=FixMonthlyAccountReportView`
Expected: new `src/db/migrations/0016_FixMonthlyAccountReportView.sql` containing `DROP VIEW IF EXISTS "monthly_account_reports"` and a `CREATE VIEW` with the new SQL, plus `meta/0016_snapshot.json` and an updated `meta/_journal.json`. Inspect the SQL to confirm no `journal_id` projection/grouping.

Run: `pnpm drizzle:up` (start `docker compose up -d db` first if the local database is not running)
Expected: migration applied without error.

Run: `pnpm test -- src/modules/reports`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/modules/reports/infrastructure/db/schemas.ts src/modules/reports/infrastructure/db/schemas.spec.ts src/modules/reports/domain/account-report.ts src/modules/reports/infrastructure/db/mappers.ts src/modules/reports/application/services/account-report.service.spec.ts src/db/migrations/0016_FixMonthlyAccountReportView.sql src/db/migrations/meta/0016_snapshot.json src/db/migrations/meta/_journal.json
git commit -m "fix(reports): aggregate monthly account reports across journals"
```

---

### Task 7: Card detail page at `/accounts/[id]`

**Files:**
- Create: `src/app/accounts/[id]/page.tsx`
- Create: `src/app/accounts/[id]/content.tsx`
- Create: `src/app/accounts/[id]/labels.ts`
- Create: `src/app/accounts/[id]/content.spec.tsx`
- Modify: `src/modules/accounts/application/services/account.service.spec.ts` (add `getAccount` ownership test)

**Interfaces:**
- Consumes: `provideAccountServices().getAccount(id, userId)` → `AccountDetailedDto | undefined`; `provideReportServices().getMonthlyAccountSummary({ accountId })` → `AccountSummaryDto` (Task 6); `provideJournalServices().getTransactionsByAccount(userId, id)` → `AccountTransactionDto[]` (Task 5); reports `MonthlyUsage` (`{ item: MonthlySpend; language; orientation?: "title" | "month" }`) and `PaymentDueRow` (`{ item: PaymentDue; language; format?: "compact" | "full" }`); `getCurrentUserId`, `notFound` from `next/navigation`, `headers` from `next/headers`.
- Produces: route `/accounts/[id]`; `AccountDetailLabels` / `accountDetailLabels`; `AccountDetailContentProps { account: AccountDetailedDto; summary: AccountSummaryDto; transactions: AccountTransactionDto[] }`.

- [ ] **Step 1: Write failing tests**

(a) In `src/modules/accounts/application/services/account.service.spec.ts`, add inside the ownership-guard describe:

```ts
describe("getAccount", () => {
  it("returns undefined for an account owned by another user", async () => {
    const { service } = buildService();
    await expect(
      service.getAccount("acc-1", foreignUserId.value)
    ).resolves.toBeUndefined();
  });
});
```

(b) Create `src/app/accounts/[id]/content.spec.tsx`:

```tsx
import { I18nProvider } from "@/components/common/i18n";
import { AccountDetailedDto } from "@/modules/accounts/application/dto/dtos.types";
import { AccountSummaryDto } from "@/modules/reports/application/dto/dtos.types";
import { AccountTransactionDto } from "@/modules/journals/application/dto/dtos.types";
import { render, screen } from "@testing-library/react";
import { AccountDetailContent } from "./content";

const expiredCard: AccountDetailedDto = {
  id: "acc-1",
  type: "credit",
  isActive: true,
  status: "expired",
  displayName: "Old Visa (**** 1234)",
  owner: { userId: "u1", firstName: "A", lastName: "B", email: "a@b.com" },
  bankName: "Bank",
  last4: "1234",
  statementDay: 15,
  gracePeriodInDays: 30,
  expiration: "2025-12-31",
} as AccountDetailedDto;

const summary: AccountSummaryDto = {
  monthlySpends: [
    {
      account: { displayName: "Old Visa (**** 1234)", type: "credit" },
      month: "2025-12",
      spentAmount: { amount: 100000, currency: "VND" },
    },
  ],
  upcomingDues: [],
};

const transactions: AccountTransactionDto[] = [
  {
    id: "t2",
    title: "Dinner",
    amount: 20000,
    accountId: "acc-1",
    date: "2025-12-10",
    paidBy: "u1",
    type: "EXPENSE",
    status: "APPROVED",
    tags: [],
    currency: "VND",
  },
  {
    id: "t1",
    title: "Coffee",
    amount: 5000,
    accountId: "acc-1",
    date: "2025-12-09",
    paidBy: "u1",
    type: "EXPENSE",
    status: "APPROVED",
    tags: [],
    currency: "VND",
  },
];

const renderContent = (props: Partial<Parameters<typeof AccountDetailContent>[0]> = {}) =>
  render(
    <I18nProvider language="en">
      <AccountDetailContent
        account={expiredCard}
        summary={summary}
        transactions={transactions}
        {...props}
      />
    </I18nProvider>
  );

describe("AccountDetailContent", () => {
  it("shows the card heading, expired badge and back link", () => {
    renderContent();
    expect(screen.getByRole("heading", { name: /Old Visa/ })).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to accounts/i })).toHaveAttribute(
      "href",
      "/accounts"
    );
  });

  it("renders the monthly summary above the transaction history", () => {
    renderContent();
    expect(screen.getByText("Spending Summary")).toBeInTheDocument();
    const history = screen.getByText("Transaction History");
    expect(screen.getByText("Coffee")).toBeInTheDocument();
    expect(screen.getByText("Dinner")).toBeInTheDocument();
    // Summary heading appears before history heading in document order
    expect(
      screen.getByText("Spending Summary").compareDocumentPosition(history) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("shows empty states when the card has no history", () => {
    renderContent({
      summary: { monthlySpends: [], upcomingDues: [] },
      transactions: [],
    });
    expect(screen.getByText("No spending recorded yet.")).toBeInTheDocument();
    expect(
      screen.getByText("No transactions recorded for this account yet.")
    ).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test -- "src/app/accounts/[id]/content.spec.tsx" src/modules/accounts/application/services/account.service.spec.ts`
Expected: FAIL — cannot resolve `./content`; getAccount test may pass already (it guards existing behaviour — keep it).

- [ ] **Step 3: Implement labels, content, and page**

`src/app/accounts/[id]/labels.ts`:

```ts
import { Language } from "@/components/common/i18n";

export interface AccountDetailLabels {
  backToAccounts: string;
  spendingSummary: string;
  upcomingDues: string;
  transactionHistory: string;
  noSummary: string;
  noTransactions: string;
  inactive: string;
  expired: string;
  expiration: string;
}

export const accountDetailLabels: Record<Language, AccountDetailLabels> = {
  en: {
    backToAccounts: "Back to accounts",
    spendingSummary: "Spending Summary",
    upcomingDues: "Upcoming Dues",
    transactionHistory: "Transaction History",
    noSummary: "No spending recorded yet.",
    noTransactions: "No transactions recorded for this account yet.",
    inactive: "Inactive",
    expired: "Expired",
    expiration: "Expiration",
  },
  vi: {
    backToAccounts: "Quay lại tài khoản",
    spendingSummary: "Tổng quan chi tiêu",
    upcomingDues: "Các khoản sắp đến hạn",
    transactionHistory: "Lịch sử giao dịch",
    noSummary: "Chưa có chi tiêu nào được ghi nhận.",
    noTransactions: "Chưa có giao dịch nào cho tài khoản này.",
    inactive: "Không hoạt động",
    expired: "Hết hạn",
    expiration: "Ngày hết hạn",
  },
};
```

`src/app/accounts/[id]/content.tsx` — `"use client"` component with props `AccountDetailContentProps`:
- `useI18n()` for `language`; `labels = accountDetailLabels[language]`.
- **Header**: `Link href="/accounts"` with `ArrowLeft` icon + `labels.backToAccounts`; `<h1>` with `account.displayName`; `<Badge>` when `account.status !== "active"` (`variant="destructive"` for `"expired"`, `"secondary"` otherwise; text `labels[account.status]`); card-type line (`account.type`, capitalized) plus, for credit: `account.bankName`, `account.last4`, and `${labels.expiration}: ${account.expiration}`; for debit: `account.bankName`, `account.last4`.
- **Summary card** (`Card`/`CardHeader`/`CardTitle`/`CardContent`/`Separator`): title `labels.spendingSummary`. If `summary.monthlySpends.length === 0 && summary.upcomingDues.length === 0` → `<p>{labels.noSummary}</p>`. Else:
  - each `monthlySpends` renders `<MonthlyUsage key={index} item={spend} language={language} orientation="month" />`;
  - when `summary.upcomingDues.length > 0`, a sub-heading `labels.upcomingDues` and `<PaymentDueRow key={index} item={due} language={language} />` for each due.
- **Transaction history card**: title `labels.transactionHistory`. If empty → `<p>{labels.noTransactions}</p>`. Else group `transactions` by `date` preserving the incoming (newest-first) order into a `Map<string, AccountTransactionDto[]>`; for each date render a date heading (`DateTime.fromISO(date, { zone: "utc" }).setLocale(language).toLocaleString(DateTime.DATE_MED)` — match the journals date heading styling: `text-sm font-semibold text-muted-foreground`) and one row per transaction: `title`, type badge/text, status, and `new Intl.NumberFormat("de-DE", { style: "currency", currency: transaction.currency }).format(transaction.amount)` right-aligned, separated with `Separator`.
- Page `src/app/accounts/[id]/page.tsx`: mirror `src/app/accounts/page.tsx`:

```tsx
import { Skeleton } from "@/components/ui/skeleton";
import { provideAccountServices } from "@/modules/accounts/account.module";
import { getCurrentUserId } from "@/modules/auth/presentation/api/current-user";
import { provideJournalServices } from "@/modules/journals/journal.module";
import { provideReportServices } from "@/modules/reports/reports.module";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AccountDetailContent } from "./content";

async function AccountDetailData({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const headerStore = await headers();
  const userId = (await getCurrentUserId(headerStore))!;
  const account = await provideAccountServices().getAccount(id, userId);
  if (!account) {
    notFound();
  }
  const [summary, transactions] = await Promise.all([
    provideReportServices().getMonthlyAccountSummary({ accountId: id }),
    provideJournalServices().getTransactionsByAccount(userId, id),
  ]);
  return (
    <AccountDetailContent
      account={account}
      summary={summary}
      transactions={transactions}
    />
  );
}

function AccountDetailSkeleton() {
  return (
    <div className="w-full p-6 space-y-4">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-48 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function AccountDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AccountDetailSkeleton />}>
      <AccountDetailData params={params} />
    </Suspense>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test -- "src/app/accounts/[id]/content.spec.tsx" src/modules/accounts/application/services/account.service.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add "src/app/accounts/[id]/page.tsx" "src/app/accounts/[id]/content.tsx" "src/app/accounts/[id]/labels.ts" "src/app/accounts/[id]/content.spec.tsx" src/modules/accounts/application/services/account.service.spec.ts
git commit -m "feat(accounts): add card detail page with summary and history"
```

---

### Task 8: Accounts page — active list, expandable inactive section, links to detail

**Files:**
- Modify: `package.json`, `pnpm-lock.yaml` (via `pnpm add @radix-ui/react-collapsible`)
- Create: `src/components/ui/collapsible.tsx`
- Modify: `src/app/accounts/content.tsx`
- Modify: `src/app/accounts/labels.ts`
- Modify: `src/modules/accounts/presentation/components/account-item.tsx`
- Modify: `src/modules/accounts/presentation/labels.ts`
- Modify: `src/app/accounts/content.spec.tsx`

**Interfaces:**
- Consumes: `AccountBasicDto.status` (Task 2); `/accounts/[id]` detail route (Task 7); `Badge` from `@/components/ui/badge`; shadcn Collapsible (`Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` from `@/components/ui/collapsible`).
- Produces: `AccountCard` prop `titleHref?: string` (wraps `CardTitle` text in Next `Link` when set); `AccountLabels.inactive` / `AccountLabels.expired`; `AccountPageLabels.inactiveAccounts`.

- [ ] **Step 1: Add the failing page tests**

In `src/app/accounts/content.spec.tsx` add a second `describe("MyAccountPageContent tiers", ...)` for a render helper accepting accounts:

- `activeAccounts`: `[account]`; `inactiveAccount`: `{ ...account, id: "acc-2", type: "debit", isActive: false, status: "inactive", displayName: "Gym Card" }`; `expiredAccount`: `{ ...account, id: "acc-3", type: "credit", status: "expired", displayName: "Old Visa" }`.

Tests:
1. `hides inactive and expired accounts behind the section toggle` — render with `[account, inactiveAccount, expiredAccount]`; expect "Wallet" visible, "Gym Card" and "Old Visa" not in the document; expect a button named `/inactive accounts \(2\)/i`; `fireEvent.click` it; expect "Gym Card" and "Old Visa" now in the document.
2. `labels an expired account` — expand as above; expect `screen.getByText("Expired")` in the document.
3. `links the active card to its detail page` — render with `[account]`; expect `screen.getByRole("link", { name: "Wallet" })` to have `href="/accounts/acc-1"`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test -- src/app/accounts/content.spec.tsx`
Expected: FAIL — "Gym Card" currently rendered in the main grid; no link; no toggle button.

- [ ] **Step 3: Add primitive, labels, and implement the split**

- Add the Radix collapsible dependency: `pnpm add @radix-ui/react-collapsible`.
- Create `src/components/ui/collapsible.tsx` using the shadcn new-york convention (same `data-slot` + function-component style as `src/components/ui/tabs.tsx`):
  ```tsx
  "use client";

  import * as CollapsiblePrimitive from "@radix-ui/react-collapsible";

  function Collapsible(props: React.ComponentProps<typeof CollapsiblePrimitive.Root>) {
    return <CollapsiblePrimitive.Root data-slot="collapsible" {...props} />;
  }
  function CollapsibleTrigger(props: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>) {
    return <CollapsiblePrimitive.CollapsibleTrigger data-slot="collapsible-trigger" {...props} />;
  }
  function CollapsibleContent(props: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>) {
    return <CollapsiblePrimitive.CollapsibleContent data-slot="collapsible-content" {...props} />;
  }

  export { Collapsible, CollapsibleTrigger, CollapsibleContent };
  ```
- `src/modules/accounts/presentation/labels.ts`: add `inactive: string` and `expired: string` to `AccountLabels` — en `"Inactive"`, `"Expired"`; vi `"Không hoạt động"`, `"Hết hạn"`.
- `src/app/accounts/labels.ts`: add `inactiveAccounts: string` to `AccountPageLabels` — en `"Inactive accounts"`, vi `"Tài khoản không hoạt động"`.
- `src/modules/accounts/presentation/components/account-item.tsx`:
  - add optional `titleHref?: string` prop; when set, render `<CardTitle><Link href={titleHref} className="hover:underline">{account.displayName}</Link></CardTitle>` (import `Link` from `next/link`), else keep plain text.
  - replace the `{account.type} {!account.isActive ? "(inactive)" : ""}` line with the type plus, when `account.status !== "active"`, a `<Badge variant={account.status === "expired" ? "destructive" : "secondary"}>` showing `account.status === "expired" ? labels.expired : labels.inactive`.
- `src/app/accounts/content.tsx`:
  - split `visibleAccounts` into `activeAccounts = visibleAccounts.filter((a) => a.status === "active")` and `inactiveAccounts = visibleAccounts.filter((a) => a.status !== "active")`.
  - extract a local `renderAccountCard(account: AccountBasicDto)` that renders the existing `<AccountCard key={account.id} ... layout="row" titleHref={`/accounts/${account.id}`} />` with the same commands.
  - render active cards as before (mapped via `renderAccountCard`), then, when `inactiveAccounts.length > 0`, a full-width `Collapsible` (`className="col-span-2 lg:col-span-3 mt-4"`):
    - `CollapsibleTrigger asChild` → `<Button variant="ghost" className="gap-2"><ChevronDown /> {labels.inactiveAccounts} ({inactiveAccounts.length})</Button>`
    - `CollapsibleContent` → `<div className="grid lg:grid-cols-3 grid-cols-2 gap-2 mt-2">{inactiveAccounts.map(renderAccountCard)}</div>`

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm test -- src/app/accounts/content.spec.tsx`
Expected: PASS (existing deletion tests + 3 new tests).

- [ ] **Step 5: Commit**

```bash
git add package.json pnpm-lock.yaml src/components/ui/collapsible.tsx src/app/accounts/content.tsx src/app/accounts/labels.ts src/modules/accounts/presentation/components/account-item.tsx src/modules/accounts/presentation/labels.ts src/app/accounts/content.spec.tsx
git commit -m "feat(accounts): split active and inactive accounts with detail links"
```

---

### Final verification (after all tasks)

- [ ] Run `pnpm lint` — expected: no errors.
- [ ] Run `pnpm test` — expected: full suite passes.
- [ ] Run `pnpm build` — expected: production build succeeds.
- [ ] Review `git status` — only intended files changed; `transactions.csv` and `.env*` remain untracked and uncommitted.
