# Upcoming Features

Living backlog of features that are planned but not built yet. From now on,
new planned features are tracked here (not in the user guide): when a feature
is agreed, or a current limitation is accepted as future work, add an entry
below.

## How to add a feature

1. Add a row to the **Planned** table with the next free `UF-NN` id.
2. Keep the description to what is missing today (one or two sentences).
3. When work starts, set status to `in progress`; when it ships, move the row
   to **Shipped** (or delete it), mark the use case ✅ / 🔌 in
   [`Business.md`](../Business.md), and regenerate the user guide if the
   feature is user-facing (`pnpm test:e2e`).
4. User-facing docs stay clean: `docs/user-guide.md` and
   `docs/user-guide.vi.md` describe what exists today, not planned work.

Status values: `planned` (agreed, not started) · `in progress` · `shipped`.

## Planned

| ID | Area | Feature | What is missing today | Status |
| --- | --- | --- | --- | --- |
| UF-01 | Transactions | Transaction approval workflow | Pending / Approved / Rejected statuses exist in the data model, but every transaction is auto-approved and there is no approve/reject action. | planned |
| UF-02 | Journals | Journal settings | No way to require approval for transactions or define defaults for new tags, accounts or collaborators. | planned |
| UF-03 | Transactions | Transfers | Transactions can only be Chi tiêu (expense) or Thu nhập (income); transfer entries and destination accounts are not supported. | planned |
| UF-04 | Tags | Tag management | Tags can be created but not renamed or deleted; there is no reassignment of transactions on delete. | planned |
| UF-05 | Transactions | Transaction audit history | No change log for transactions. | planned |
| UF-06 | Transactions | Richer filters | Filtering by tags, amount range, category, status or payer is not implemented (search, month navigation and the account filter exist). | planned |
| UF-07 | Repayments | Repayment editing | A repayment cannot be edited or deleted. | planned |
| UF-08 | Spending categories | Spending-category editing | A category's limit is fixed after creation, and limit periods are monthly only. | planned |
| UF-09 | Accounts | Account balances | Accounts have no balance field or balance summaries. | planned |
| UF-10 | Accounts | E-Wallet account type | Only Tiền mặt, Thẻ ghi nợ, Thẻ tín dụng and Khoản vay exist. | planned |
| UF-11 | SaveVault | SaveVault and saving goals | Savings vaults and saving goals do not exist yet. | planned |
| UF-12 | Reporting | Dashboard page | The global dashboard page is a placeholder; summaries live on the journal and account pages for now. | planned |
| UF-13 | Reporting | Richer summaries | Summaries of income and net balance, breakdowns by collaborator, CSV export and saving-goal progress graphs are not built. | planned |
| UF-14 | Notifications | Notifications | No notifications for approval requests, saving-goal milestones or approaching due dates. | planned |
| UF-15 | Auth | SSO and password management | Sign-in is email + password only; there is no SSO flow, password change or password reset. | planned |
| UF-17 | Transactions | Index for cashback category references | `transactions.cashback_category_id` has an `ON DELETE SET NULL` foreign key but no index, so deleting a cashback category scans the transactions table. | planned |

## Shipped

| ID | Area | Feature | Status |
| --- | --- | --- | --- |
| UF-16 | Accounts | Credit-card cashback categories and effective-cost view | shipped |
