# SpendWise (Finance Journal Model)

> Planned features are tracked in [docs/upcoming-features.md](docs/upcoming-features.md) and confirmed bugs in [docs/known-issues.md](docs/known-issues.md). New features added from now on are recorded there rather than in the user guide.

## ✨ Glossary

| Term                             | Definition                                                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| **Finance Journal**              | A shared ledger where multiple users (Collaborators) record financial transactions (Transactions). Previously called SpendPad.   |
| **Collaborator**                 | A member of a Finance Journal. Includes the Owner and other invited members who can create Transactions. Previously called SpendBuddy. |
| **Transaction**                  | A single financial transaction entry. Currently an expense or income; transfer entries are planned.                             |
| **Account**                      | A personal financial account a Transaction is recorded against. Types: Cash, Debit, Credit, Loan. (Destination accounts for transfers are planned.) |
| **Tag**                          | A label used to flexibly group or describe Transactions (e.g., "F&B", "Salary", "Vacation").                                    |
| **Spending Category**            | A per-journal spending envelope with a monthly limit (e.g., "Food & Drinks"). Spent amounts are tallied from the journal's expense transactions assigned to the category. |
| **Repayment**                    | A recorded pay-off of a credit/loan statement period. The repayment amount is auto-computed from that statement window's transactions. |
| **Cashback Category**            | A named cashback rate (in basis points) with an optional monthly cap, owned by a credit Account. At most one category per card is the default. |
| **Effective Cost**               | For a credit card: `spent − cashback` for one currency and calendar month. |
| **Approval Status** (planned)    | A workflow for validating Transactions. Statuses: Pending, Approved, Rejected. The data model carries the statuses, but the workflow is not exposed yet — Transactions are auto-approved. |
| **SaveVault** (planned)          | A separate entity for tracking savings goals, using similar account and tagging structures.                                     |
| **Saving Goal** (planned)        | A specific target inside SaveVault that a user saves money towards (e.g., "Emergency Fund", "New Laptop").                      |
| **Settings** (planned)           | Customizable rules per Finance Journal (e.g., approval requirement for Transactions, access permissions).                       |

## 🔍 Use Cases

Status legend: ✅ built and available in the UI · 🔌 built as a REST API only (no UI yet) · 🚧 planned, not implemented.

### Onboarding & Sign-in

- ✅ Sign in with email and password (JWT session cookies, refreshed automatically).
- ✅ Sign out from the top navigation bar.
- ✅ Read the in-app user guide from the **Hỗ trợ** / Help tab (`/help`), rendered from `docs/user-guide.vi.md` or `docs/user-guide.md` according to the app language (currently Vietnamese); both editions share the screenshots in `docs/user-guide/screenshots/`.
- ✅ Complete your profile (first name, last name, gender, date of birth, nationality) — enforced on first sign-in.
- 🔌 Register a new user with `{ email, password }` via `POST /api/registration` (the sign-up page is currently disabled, so accounts are created through the API).
- 🚧 SSO sign-in (a Google button renders, but no OAuth flow is wired up).
- 🚧 Password change / reset.

### Finance Journal Management

- ✅ Create a new Finance Journal (title + currency).
- ✅ Browse journals and open one to record transactions in.
- ✅ Invite Collaborators (by email; the invitee must already be registered — the UI grants write access, the API also supports read-only).
- ✅ Remove Collaborators.
- 🔌 Edit a journal (title only; currency changes are rejected once transactions exist).
- 🔌 Archive / unarchive a journal (archived journals reject new transactions and account changes).
- 🔌 Delete a journal (owner only; cascades to transactions, tags, collaborators, linked accounts, repayments and spending categories).
- 🚧 Manage settings for Transaction approval (the flag exists in the data model but no API or UI can set it).

### Transaction Management

- ✅ Create a Transaction (expense or income; transfer is 🚧 planned) with title, amount, date, source account, payer, up to 3 tags, optional note and optional spending category.
- ✅ Edit a Transaction.
- ✅ Delete a Transaction (with confirmation).
- ✅ Duplicate a Transaction.
- ✅ View Transaction details.
- ✅ Add Tags to a Transaction (unknown tags are created automatically).
- ✅ Browse Transactions by month, search by title/notes, and filter by account.
- 🚧 Approve or Reject a Transaction (statuses exist in the data model, but every Transaction is auto-approved today).
- 🚧 View audit history for changes to Transactions.
- 🚧 Filter Transactions by tags, amount range, category, status or payer (server-side).

### Account Management

- ✅ Create new Accounts (Cash, Debit, Credit, Loan — one Cash account per user; an E-Wallet type is 🚧 planned). Known issue: Loan creation in the UI fails client-side validation on Original Amount (`Invalid input: expected number, received string`); create loans via `POST /api/accounts` until fixed.
- ✅ Edit Accounts (e.g., statement day, grace period, expiration and credit limit for Credit; loan dates and original amount for Loan).
- ✅ Delete Accounts (refused while transactions, repayments or journal links still reference them).
- ✅ Activate / deactivate Accounts (credit cards past expiration display as expired).
- ✅ Link your own Accounts into a journal (or create-and-link in one step) and unlink them.
- ✅ View an Account's detail page: monthly usage, credit-limit utilization, upcoming dues and transaction history.
- ✅ Manage a credit card's cashback categories and default (rate, optional monthly cap, default radio).
- ✅ Track a card's monthly spend, cashback and effective cost (with per-category breakdown, cap meters and transaction pills).
- 🚧 Account balances.

### Repayment Management

- ✅ Pay off a credit/loan statement due (the amount is computed from the statement window; the payment date is recorded).
- ✅ See which statement dues are already paid off.
- 🚧 Edit or delete a Repayment.

### Spending Category Management

- ✅ Create a per-journal Spending Category with a monthly limit.
- ✅ Track spent vs. limit (color-coded progress bar and remaining amount).
- ✅ Delete a Spending Category (its Transactions are unlinked, not deleted).
- 🚧 Edit a category's limit.
- 🚧 Non-monthly limit periods (daily/weekly/yearly exist in the domain but creation is hardcoded to monthly).

### Tag Management

- ✅ Create a Tag inside a Finance Journal (from the transaction form; referencing a new tag creates it).
- 🚧 Edit Tag name.
- 🚧 Delete Tag (optionally reassign linked Transactions).

### SaveVault Management (planned)

- 🚧 Create a SaveVault.
- 🚧 Add Saving Goals.
- 🚧 Create Saving Transactions toward a Goal.
- 🚧 Track progress of Saving Goals.
- 🚧 Manage SaveVault Collaborators (optional).

### Settings Management (planned)

- 🚧 Set whether backdated Transactions require approval.
- 🚧 Set whether all new Transactions require approval.
- 🚧 Define default rules for new Tags, Accounts, or Collaborators.

### Dashboard and Reporting

- ✅ View monthly summaries in a journal (total spent, change vs. previous month).
- ✅ View breakdowns by Account and by top Tags.
- ✅ Graphs: spending by account and per-account monthly usage (credit-limit utilization included).
- ✅ View upcoming credit/loan payment dues, with payoff action.
- ✅ View account-level summaries on the accounts pages (monthly spending, credit-limit utilization).
- ✅ View a credit card's monthly cashback and effective cost.
- 🚧 A global dashboard page (currently a placeholder, not linked in navigation).
- 🚧 View summaries of incomes and net balance.
- 🚧 View breakdowns by Collaborator.
- 🚧 Export transactions to CSV.
- 🚧 Saving goal progress graphs.

### Notifications (future phase)

- 🚧 Notify when a Transaction requires approval.
- 🚧 Notify when a Saving Goal milestone is hit.
- 🚧 Notify when due dates on accounts are approaching.
