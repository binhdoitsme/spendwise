# Known Issues

Confirmed bugs and limitations in the current build, tracked here rather than
in the user guide. Add new entries as they are found; the Playwright
`e2e/user-guide` specs work around several of them (noted per item) — remove
the workaround when the issue is fixed.

## How to add an issue

1. Add a `### KI-NN — <title>` section under **Open** with the next free id.
2. Fill in: screen/step where it happens, what the user sees, what should
   happen, workaround (if any), and status.
3. When fixed: remove the section (or move it to **Fixed** with the fix
   commit) and drop any spec workaround tied to it.

Status values: `open` · `fixed`.

## Open

### KI-01 — Loan account creation fails in the UI

- **Where:** Accounts → **Tạo tài khoản mới** → **Khoản vay** (user guide 3.5)
- **Symptom:** the **Số tiền gốc** ("Original Amount") field reports
  `Invalid input: expected number, received string` and the form does not
  save, so loan accounts cannot be created in the app.
- **Expected:** a loan account is created.
- **Cause (hint):** `originalAmount` reaches the zod schema as a string
  instead of a number.
- **Workaround:** create the loan through the API (`POST /api/accounts`
  with `type: "loan"`); the e2e spec does this.
- **Status:** open

### KI-02 — The journal's monthly summary includes income

- **Where:** Journal → **Giao dịch** → **Tóm tắt hàng tháng** (user guide 8.1)
- **Symptom:** **Tổng chi tiêu** ("Total Expenses") adds every transaction of
  the month, income included: with the guide's demo data it shows
  `6.450.000 ₫` (1,200,000 dinner + 250,000 coffee + 5,000,000 income) and a
  change of `+4.150.000 ₫` against last month's `2.300.000 ₫`. The top-tag
  list and the account pie include income as well (hence **Income** at
  `5.000.000 ₫`).
- **Expected:** expenses only; the server-side aggregate endpoint already
  counts expenses only (1,450,000, change −850,000) and is correct.
- **Workaround:** read the card as the month's total transaction volume.
- **Status:** open

### KI-03 — Removing a collaborator leaves a stale list

- **Where:** Journal → **Quyền truy cập** → remove a collaborator (user guide 7.3)
- **Symptom:** the removal succeeds on the server, but the member stays
  visible in the list until the journal data is loaded again.
- **Expected:** the list updates immediately.
- **Workaround:** reload the page; the e2e spec reloads before asserting.
- **Status:** open

### KI-04 — Signed out when the session refreshes under load

- **Where:** any screen, around the 30-second access-token expiry.
- **Symptom:** the access token expires after 30 seconds and the next
  requests refresh it. If several requests arrive at the same instant around
  expiry, one refresh rotates the refresh token and the other fails — the
  session is cleared and the user is sent back to the sign-in page.
- **Expected:** a transparent refresh for concurrent requests.
- **Workaround:** sign in again. The e2e harness avoids the trigger with a
  single `PATCH /api/sessions` heartbeat every 10 s from the page (see
  `e2e/helpers/auth.ts`).
- **Status:** open

### KI-05 — Spending-category progress is wrong on non-UTC servers

- **Where:** Journal → **Quỹ chi tiêu** progress bar.
- **Symptom:** month buckets for spending categories are computed in the
  server's local timezone but read as UTC, so on a server whose timezone is
  not UTC the bar can show no spent amount for the current month (a December
  spend lands under the previous month's key).
- **Expected:** month buckets match the journal month on any server timezone.
- **Workaround:** run the server and database in UTC. The e2e run pins UTC
  (`TZ=UTC`, `timezoneId: "UTC"`).
- **Status:** open

### KI-06 — Account page can show a stale cashback month after a transaction

- **Where:** Accounts → credit card detail → **Hoàn tiền** card (user guide
  9.4 and 9.5).
- **Symptom:** after recording a transaction in a journal and navigating back
  to the card page in the same session, the cashback card can still show the
  numbers from the previous visit (the new expense missing from **Chi tiêu
  trên thẻ**, the cap meter not yet reached). The cashback API already
  returns the fresh data at that moment.
- **Expected:** the card reflects the new transaction immediately.
- **Cause (hint):** the Next.js client router cache reuses the previous
  visit's payload for the same URL; a full reload or letting the entry expire
  refreshes it.
- **Workaround:** reload the page; the e2e spec (`09-card-cashback.spec.ts`)
  reloads before asserting.
- **Status:** open

## Fixed

_None yet._
