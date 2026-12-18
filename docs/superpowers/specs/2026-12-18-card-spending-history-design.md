# Card spending history design

Date: 2026-12-18
Status: awaiting approval

## Intent and why

Users track spending on cards (debit/credit accounts). Cards expire or get
deactivated, and deactivated cards will no longer be shown in the main
account list — but their spending history must stay reachable and complete.
Today an expired card is still selectable for new transactions (the
expiration date is stored but never read), inactive cards clutter the
accounts page, and there is no per-card view of past spending. This design
makes a card's lifecycle explicit and gives every card — active or not — a
drill-in page with its full history.

## Goals

- Accounts page shows two tiers: active accounts, and a collapsed
  expandable "inactive accounts" section (with count) that can be expanded
  per account to reach its history. The split applies to all account types
  (cash/debit/credit/loan — all can be deactivated), not just cards
  (my call; the product owner spoke of "cards" but the page lists every
  type and cash/loan would otherwise be left floating between tiers).
- A card detail page at `/accounts/[id]` with the monthly summary on top
  (monthly spend, credit limit utilization, repayment status, due dates)
  and the raw transaction list below, across all journals the user can
  access that the card is linked to.
- Expiration is enforced: a credit card past its expiration date is treated
  as inactive automatically (computed, no stored flag flips, no scheduled
  jobs). Expired cards get an "expired" badge; deactivated ones "inactive".
- The server rejects creating transactions on expired cards, same as
  deactivated ones (existing `ensureAccountCanBeSelected` guard).
- Unlinking an account from a journal stays refused while the journal has
  any transactions on that account, and the guard is extended to also
  refuse while the journal has repayments on it (current gap: repayments
  carry `accountId + journalId` but are not checked).
- The `monthly_account_reports` reporting view is fixed to aggregate per
  account + statement period across journals (one row per account and
  period, cross-journal totals). Today each row already sums all of the
  card's transactions while the GROUP BY includes `journal_id`, so a card
  linked to N journals yields N duplicated rows — latent while cards are
  single-journal, wrong on the detail page. Requires a migration with the
  `schemas.ts` view definition kept in sync.
- `linkAccount` gains an ownership check: only your own accounts can be
  linked to a journal (today any write-collaborator who learns an account
  id can link someone else's card and record transactions on it). With
  that in place, the card detail page shows the card's complete history —
  every journal it is linked to — and the summary and transaction list
  reconcile without extra access-scoping in reports.
- Reuse existing UI components wherever possible (reports `MonthlyUsage`,
  shadcn primitives, the journals transaction list styling). Agreed with
  the product owner as a standing instruction for this feature.

## Non-goals

- Card replacement/merge flows: a reissued card is a new account; history
  stays with the old one.
- Editing or deleting transactions from the card detail page (links into
  journals can come later).
- CSV export of a card's history.
- Any scheduled job or background process.

## Anti-goals

- Writing `isActive = false` to the DB when a card expires (expiry is
  computed from `credit_expiration_date`).
- Hiding a card's history because it is inactive/expired — history must
  remain resolvable and viewable.
- Accounts module reading journals' DB tables directly; cross-context
  access goes through ports per AGENTS.md.

## Constraints

- Modular monolith with DDD layering (AGENTS.md): no Drizzle in
  domain/application, cross-context via `application/contracts` ports
  implemented under `infrastructure/external/`, composition roots in
  `<context>.module.ts`.
- Every user-visible string via labels files, `en` and `vi`.
- One DB change is expected: the `monthly_account_reports` view fix
  (migration SQL plus the matching `schemas.ts` view definition, kept in
  sync per AGENTS.md; never edit an applied migration). Everything else
  in this design is computed or already stored.
- TypeScript strict; `pnpm lint` and `pnpm test` must pass; specs updated
  for changed domain/service behaviour.

## Approaches considered

1. **Card detail page at `/accounts/[id]` (chosen).** Async server page
   per the `journals/[id]/page.tsx` pattern, composing three services:
   accounts (card info), reports (existing `getMonthlyAccountSummary`
   already accepts a lone `accountId` and aggregates cross-journal), and a
   new journals-module use case for the transaction list. Journals owns
   transactions, so the new query lives there behind a port; the accounts
   page simply links to the detail page. Shareable URLs, thin delivery
   layer, maximal reuse.
2. **Everything inline on the accounts page.** Expanding a card shows
   summary + transactions in place. Rejected: fattens the accounts page
   with new client-side fetch paths, duplicates the reports UI wiring, no
   shareable URL.
3. **A "card history report" in the reports module.** Rejected: reports
   would need a new port into raw transactions anyway (it currently only
   consumes aggregates), blurring the module boundary since journals owns
   transaction data.

The accounts-page split and the unlink-guard fix are identical under all
three.

## The how, as decided

### Domain: effective status

`Account` (accounts module) gains an intention-revealing query, e.g.
`isUsable()` or `getStatus(): "active" | "inactive" | "expired"`:

- credit: usable iff `isActive` and `expiration` (stored end-of-month) is
  not in the past;
- cash/debit/loan: usable iff `isActive`.

No account domain spec exists yet — create `account.spec` covering status
behaviour (deactivated, expired, boundary at end-of-month).

### Exposing status

- Accounts DTOs (`AccountBasicDto`) expose the computed status (and keep
  `isActive` for the form). The accounts page splits on status client-side
  in `content.tsx`: active tier first, then a collapsed "inactive accounts"
  section (count in the header). `components/ui` has no Collapsible or
  Accordion yet, so add the shadcn Collapsible primitive via the shadcn
  convention (AGENTS.md's sanctioned way — not hand-rolling). Each account
  links to `/accounts/[id]`; inactive ones carry the
  expired/inactive badge. This link applies to active cards too (my call —
  the detail page serves both).
- Journals' `AccountResolver` contract (`application/contracts/
  account-resolver.ts`) gains the computed status next to `isActive`;
  `ensureAccountCanBeSelected` rejects unusable accounts (expired as well
  as deactivated). The transaction form's account picker filters on the
  new status (an already-selected account still displays, as today). The
  status must be threaded through the whole chain: resolver contract ->
  journal-accounts DTO (`transaction-tab.tsx` builds it) -> picker
  filter. No account domain spec exists yet — create one alongside the
  status behaviour.

### Card detail page

- `/accounts/[id]/page.tsx` — async server component, `getCurrentUserId`
  from headers, calls `provideAccountServices().getAccount(id, userId)`
  (404 handling for missing/foreign), `provideReportServices()
  .getMonthlyAccountSummary({ accountId })`, and the new transaction
  listing; renders a client `content.tsx` with serializable props.
- Summary on top reuses the reports `MonthlyUsage` component on top of
  `getMonthlyAccountSummary` (after the view fix above; the service
  itself is unchanged).
- Transaction list below: date-grouped rows styled after the journals
  transaction tab; rendered server-side, no new client API needed for
  MVP.

### Cross-journal transaction listing (journals module)

- New use case (e.g. on `JournalService` or a `TransactionServices`):
  given `userId + accountId`, return transaction DTOs for all journals
  where the account is linked (`journal_accounts`) and the user can
  access. With the `linkAccount` ownership fix, the card owner — the only
  viewer who can reach the detail page — has access to every journal
  their card is linked to, so this equals "all journals the card is
  linked to" and reconciles with the summary. Transactions recorded by
  collaborators in shared journals on this card are included by design
  (it is the card's history).

- Repository side: journals' transaction `findBy` already filters by
  account but is journal-scoped; add a cross-journal read (join
  accessible journals + `journal_accounts`, then filter by account,
  newest first). Details (single query vs. loop over accessible journals,
  pagination) left to the builder.

### Link ownership check

`JournalService.linkAccount` must verify the account belongs to the
caller before linking (resolve the account via the existing
`AccountResolver` port and compare `userId`). Spec covers: linking your
own account succeeds; linking another user's account fails with a domain
error.

### Unlink guard fix

`JournalService.unlinkAccount` currently refuses only when a transaction
references the account. Extend it to also refuse when a repayment
(`repayments.accountId = accountId` in that journal) exists, mirroring
the delete guard in `DrizzleAccountRepository.delete`. Update the service
spec.

### i18n

New labels (en + vi) for: the inactive-cards section header with count,
"expired"/"inactive" badges, and the detail page (title, summary and
history section headings, empty states).

## What's left to the builder

- Exact naming of the domain status method and DTO field.
- Shadcn primitive choice for the collapsible section.
- Repository implementation shape for the cross-journal listing.
- Whether the detail page needs a client API route (only if interactivity
  like pagination/filtering is added; MVP is server-rendered).
- Spec placement and granularity beyond the domain/service specs named
  above.
