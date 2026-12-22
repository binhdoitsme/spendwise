# Playwright-Driven User Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce `docs/user-guide.md` — a comprehensive, screenshot-illustrated user guide for SpendWise — where every journey is executed by Playwright against a throwaway app+DB instance, and the spec files under `e2e/` remain as the executable trace (seed of a future e2e suite).

**Architecture:** `@playwright/test` specs, one per guide chapter, run in order (`01-`…`09-`), each `test.step()` title equal to the guide step text. A Playwright global setup boots a throwaway `embedded-postgres`, applies Drizzle migrations, spawns `next dev` on port 3100 against it; global teardown destroys both. Screenshots are saved straight into `docs/user-guide/` and committed with the guide text that embeds them.

**Tech Stack:** Playwright (`@playwright/test` 1.66.1, chromium), `embedded-postgres` 18.7.0-beta.19 (real PG 18 binaries matching the docker dev DB), Next.js dev server, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-21-user-guide-design.md` (read it first; the plan argues from it)

## Global Constraints

- pnpm only; never add npm/yarn lockfiles.
- No application-source changes. Allowed edits: new files under `e2e/`, `docs/user-guide*`, plus config-only changes to `package.json`, `jest.config.ts`, `.gitignore`.
- **Never `git add -A` / `git add .`** — the tree contains the user's in-flight work (`src/db/connection-url.ts`, `src/db/connection-url.spec.ts`, modified `drizzle.config.ts`, `src/db/index.ts`, untracked `transactions.csv`). Stage only the files each task lists.
- The suite never touches the docker DB (port 54333) or a dev server on port 3000. Its Postgres is throwaway: free port, temp data dir, wiped on teardown.
- Playwright config pins: `baseURL http://localhost:3100` (localhost, not 127.0.0.1 — session cookies are `secure: true`), chromium only, viewport 1280×800, `workers: 1`, `fullyParallel: false`, `retries: 0`, per-test timeout 180000 ms, expect timeout 15000 ms.
- `pnpm lint` passes and `pnpm test` stays green (~253 tests) and does not execute anything under `e2e/`.
- Screenshots are committed: `docs/user-guide/screenshots/<chapter>-<nn>-<slug>.png` (chapter like `01-onboarding`, step zero-padded). Playwright artifacts (`test-results/`, `playwright-report/`, `e2e/.runtime-state.json`) are gitignored.
- **Highlight convention:** a snap taken right after an interaction passes `targets` naming the element(s) the step just acted on (button, input, select, toast, dialog) so the saved PNG gets an amber highlight box on them; snaps of resulting states (created lists, empty states, whole pages) pass no `targets`. Examples: chapter 01 "Try a wrong password" targets the `Đăng nhập` button and the error toast; chapter 04's final `team-dinner-created` snap has no target (it shows the resulting row), while `new-transaction-dialog` targets the `Lưu giao dịch` button.
- Every user-visible claim in the guide must be backed by an executed spec step or a captured API response. The UI renders Vietnamese (root layout hardcodes `language="vi"`); guide prose is English with the Vietnamese label quoted and its English gloss from the labels files.
- Dates are relative to the run date ("today", "the 20th of the previous month"), never absolute, so the suite works any day.
- File/naming conventions per repo AGENTS.md: kebab-case files, double quotes, 2-space indent, `// METHOD /api/path` comment style in API-related code.

## Review Focus

1. **Toast races the screenshot** (sonner auto-dismisses ~4 s) — every step that screenshots a toast must first `expect` the toast text, then snap. Pinned in Tasks 7–10 step definitions.
2. **Secure cookies silently fail off-localhost** — `baseURL` pinned to `http://localhost:3100`; Task 3's smoke spec proves a proxy-gated page load; Task 4's UI sign-in proves cookies end-to-end.
3. **Port collisions** (3100 taken, DB port taken) — Task 2's `startThrowawayDb` allocates a free port (bind probe, retry up to 5); Task 3's setup fails loudly with a remediation message if 3100 is occupied or a stale `e2e/.runtime-state.json` exists.
4. **Leaked processes/temp dirs after a crashed run** — Task 3 writes `e2e/.runtime-state.json`, teardown kills dev server (SIGTERM→SIGKILL), stops PG (wipes its temp dir), removes the state file, and startup detects stale state with instructions.
5. **Guide/spec drift and image rot** — Task 13 verifies every image referenced in `docs/user-guide.md` exists on disk, spot-checks that guide step text equals `test.step` titles, and re-runs the whole suite so every screenshot regenerates.

---

### Task 1: Dependencies and repo config

**Files:**
- Modify: `package.json` (devDependencies, `pnpm.onlyBuiltDependencies`, `scripts`)
- Modify: `jest.config.ts` (ignore `e2e/`)
- Modify: `.gitignore` (Playwright artifacts)

**Interfaces:**
- Produces: installed `@playwright/test@1.66.1`, `embedded-postgres@18.7.0-beta.19` (+ its platform package), chromium browser binary; scripts `test:e2e` → `playwright test`.

- [ ] **Step 1: Add devDependencies + build approval**

```bash
pnpm add -D @playwright/test@1.66.1 embedded-postgres@18.7.0-beta.19 sharp@0.35.6
```

(`sharp` ships prebuilt binaries via optionalDependencies — no build-script
approval needed; it composites the highlight boxes onto screenshots.)

Then in `package.json` under the existing `pnpm` field add:

```json
"onlyBuiltDependencies": ["@embedded-postgres/darwin-arm64", "@embedded-postgres/linux-x64"]
```

Run `pnpm install` once more if prompted about build scripts, then `pnpm exec playwright install chromium`.

- [ ] **Step 2: Add scripts** — `"test:e2e": "playwright test"` and `"e2e:db-smoke": "tsx e2e/helpers/db.smoke.ts"` to `package.json` scripts.

- [ ] **Step 3: jest ignores `e2e/`** — in `jest.config.ts` add to the config object:

```ts
testPathIgnorePatterns: ["/node_modules/", "/.next/", "<rootDir>/e2e/"],
```

- [ ] **Step 4: gitignore artifacts** — append to `.gitignore`:

```
# playwright
/test-results/
/playwright-report/
e2e/.runtime-state.json
```

Do NOT ignore `docs/user-guide/screenshots/`.

- [ ] **Step 5: Verify gates still pass**

Run: `pnpm lint && pnpm test`
Expected: lint clean; jest reports ~253 tests and nothing from `e2e/`.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml jest.config.ts .gitignore
git commit -m "chore: add playwright and embedded-postgres for e2e user guide"
```

---

### Task 2: Throwaway Postgres lifecycle

**Files:**
- Create: `e2e/helpers/db.ts`
- Create: `e2e/helpers/db.smoke.ts` (permanent debug tool, run via `pnpm e2e:db-smoke`)

**Interfaces:**
- Produces in `e2e/helpers/db.ts`:

```ts
export interface ThrowawayDb {
  databaseUrl: string; // postgres://<user>:<password>@localhost:<port>/postgres
  port: number;
  dataDir: string;
  stop: () => Promise<void>; // stops PG and removes dataDir
}
export async function startThrowawayDb(): Promise<ThrowawayDb>;
```

Uses `embedded-postgres` (`new EmbeddedPostgres({ databaseDir, user: "spendwise", password: "spendwise", port, persistent: false, initdbFlags: ["--encoding=UTF8", "--locale=C"] })` → `initialise()` → `start()`). Port: bind a `net.Server` on port 0, read the assigned port, close, hand that port to PG; on `start()` failure retry with a fresh port + fresh `fs.mkdtempSync(os.tmpdir())` dir, max 5 attempts.

- [ ] **Step 1: Write `db.smoke.ts`** — a script (not a spec) that must end with exit code 0 and console output proving: `CREATE SCHEMA IF NOT EXISTS "spendwise"` succeeded, migrations applied, and one reporting view queryable:

```ts
import { Client } from "pg";
// start db -> CREATE SCHEMA IF NOT EXISTS spendwise -> run migrations -> verify
const db = await startThrowawayDb();
const client = new Client({ connectionString: db.databaseUrl });
await client.connect();
await client.query(`CREATE SCHEMA IF NOT EXISTS "spendwise"`);
await client.end();
await execMigrations(db.databaseUrl); // spawnHelper from db.ts (see Step 2)
// verify
const client2 = new Client({ connectionString: db.databaseUrl });
await client2.connect();
const views = await client2.query(
  `SELECT viewname FROM pg_views WHERE schemaname = 'spendwise'`
);
console.log("views:", views.rows.map((r) => r.viewname));
// expect monthly_account_reports among them
await db.stop();
if (fs.existsSync(db.dataDir)) throw new Error("temp dir leaked");
console.log("throwaway db lifecycle OK");
```

- [ ] **Step 2: Write `e2e/helpers/db.ts`** — `startThrowawayDb()` plus a small exported `execMigrations(databaseUrl: string): Promise<void>` that spawns `pnpm run drizzle:up` with `env: { ...process.env, DATABASE_URL: databaseUrl }` and fails on non-zero exit. (Explicit env wins: `dotenv/config` in `drizzle.config.ts` never overrides existing vars. The migrations contain no `CREATE SCHEMA`, hence the explicit schema creation before them.)

- [ ] **Step 3: Run the smoke and verify teardown**

Run: `pnpm e2e:db-smoke`
Expected: prints the view list including `monthly_account_reports`, then `throwaway db lifecycle OK`, exit 0; no `spendwise-*` temp dir left under `$TMPDIR`; `lsof -ti :54333` unchanged (docker DB untouched — it was never contacted).

- [ ] **Step 4: Lint**

Run: `pnpm lint`
Expected: clean.

- [ ] **Step 5: Commit**

```bash
git add e2e/helpers/db.ts e2e/helpers/db.smoke.ts
git commit -m "test(e2e): throwaway embedded-postgres lifecycle helper"
```

---

### Task 3: Playwright config, global setup/teardown, snap helper, smoke spec

**Files:**
- Create: `playwright.config.ts`
- Create: `e2e/global-setup.ts`, `e2e/global-teardown.ts`, `e2e/helpers/app-server.ts`, `e2e/helpers/snap.ts`
- Create: `e2e/smoke.spec.ts`

**Interfaces:**
- Consumes: `startThrowawayDb` (Task 2).
- Produces:
  - `e2e/helpers/app-server.ts`: `startAppServer(opts: { databaseUrl: string; port: number }): Promise<AppServer>` where `AppServer = { stop: () => Promise<void> }`. Spawns `pnpm run dev --port 3100` (args pass through to `next dev`) with `env: { ...process.env, DATABASE_URL: opts.databaseUrl }`; resolves when `GET http://localhost:3100/auth/sign-in` answers 2xx/3xx (poll 500 ms, timeout 120 s); `stop()` sends SIGTERM, waits 5 s, then SIGKILL.
  - `e2e/helpers/snap.ts`: `snap(page: Page, chapter: string, step: number, slug: string, opts?: { fullPage?: boolean; targets?: Locator | Locator[]; path?: string }): Promise<void>`. Default path: `docs/user-guide/screenshots/<chapter>-<nn>-<slug>.png`; `opts.path` overrides it (smoke only). Without `targets`: `page.screenshot({ path: "docs/user-guide/screenshots/" + chapter + "-" + String(step).padStart(2, "0") + "-" + slug + ".png", fullPage: opts?.fullPage })`. With `targets`: (a) `await Promise.all((targets as Locator[]).map((l) => l.scrollIntoViewIfNeeded()))`, (b) `boundingBox()` per target, (c) viewport screenshot into a buffer, (d) build an SVG overlay the size of the viewport with one rounded rect per box (6px padding, 4px `#f59e0b` stroke, `rgba(245,158,11,0.12)` fill, `rx: 8`; when 2+ targets, a small filled circle badge with the ordinal at the rect's top-left), (e) `sharp(buffer).composite([{ input: Buffer.from(svg), top: 0, left: 0 }]).toFile(path)`. A null or degenerate (≤ 2px) box logs a warning and is skipped — the screenshot still saves, unannotated; a highlight never fails the run. `fullPage` and `targets` are mutually exclusive (assert/ignore).
  - Runtime state file `e2e/.runtime-state.json` (gitignored): `{ databaseUrl, port, dataDir, devPort }` written by global setup, consumed by global teardown.

- [ ] **Step 1: Write `playwright.config.ts`** — `testDir: "./e2e"`, `globalSetup: "./e2e/global-setup.ts"`, `globalTeardown: "./e2e/global-teardown.ts"`, plus the pinned values from Global Constraints (`baseURL`, chromium project 1280×800, workers 1, fullyParallel false, retries 0, `timeout: 180000`, `expect.timeout: 15000`, `outputDir: "./test-results"`). No `webServer`.

- [ ] **Step 2: Write `e2e/global-setup.ts`** — order: (a) if `e2e/.runtime-state.json` exists, throw with the remediation message "stale e2e state from a crashed run — remove leftovers (lsof -ti :3100) and delete e2e/.runtime-state.json"; (b) `startThrowawayDb()`; (c) `CREATE SCHEMA IF NOT EXISTS "spendwise"` via `pg` Client; (d) `execMigrations(databaseUrl)`; (e) `startAppServer({ databaseUrl, port: 3100 })`; (f) warm-up `fetch("http://localhost:3100/")` and `/auth/sign-in` (turbopack compiles on demand); (g) write the state file.

- [ ] **Step 3: Write `e2e/global-teardown.ts`** — read state file → stop app server → `stop()` the DB (also `fs.rm(dataDir)` defensively) → delete state file. Fail loudly (non-zero exit) if the port 3100 process or the data dir survives.

- [ ] **Step 4: Write `e2e/smoke.spec.ts`**

```ts
import { expect, test } from "@playwright/test";

test("infrastructure smoke: throwaway app answers", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Cách sử dụng SpendWise" })).toBeVisible();
  await page.goto("/auth/sign-in");
  await expect(page.getByText("Đăng nhập vào SpendWise")).toBeVisible();
  // Exercise the annotation pipeline once, into the gitignored output dir.
  const heading = page.getByRole("heading", { name: "Đăng nhập vào SpendWise" });
  await snap(page, "smoke", 1, "annotation-check", { targets: heading, path: "test-results/smoke-annotation.png" });
  expect(fs.existsSync("test-results/smoke-annotation.png")).toBeTruthy();
});
```

(`snap`'s path override used here only by the smoke — the chapter specs
always write into `docs/user-guide/screenshots/`.)

- [ ] **Step 5: Full run, twice (idempotence + teardown)**

Run: `pnpm test:e2e && pnpm test:e2e`
Expected: both runs green (1 test each); after each run `lsof -ti :3100` prints nothing, `e2e/.runtime-state.json` gone, no `spendwise-*` temp dir in `$TMPDIR`, docker DB still up.

- [ ] **Step 6: Lint, then commit**

Run: `pnpm lint` → clean.

```bash
git add playwright.config.ts e2e/global-setup.ts e2e/global-teardown.ts e2e/helpers/app-server.ts e2e/helpers/snap.ts e2e/smoke.spec.ts
git commit -m "test(e2e): playwright harness with throwaway db and dev server"
```

---

### Task 4: Auth helpers, chapter 01 (onboarding), guide skeleton

**Files:**
- Create: `e2e/helpers/auth.ts`, `e2e/helpers/demo-data.ts`
- Create: `e2e/user-guide/01-onboarding.spec.ts`
- Create: `docs/user-guide.md` (skeleton + chapter 1)
- Screenshots: `docs/user-guide/screenshots/01-onboarding-*.png`

**Interfaces:**
- Produces in `e2e/helpers/demo-data.ts` (single source of demo facts, imported by every chapter spec):

```ts
export const DEMO_EMAIL = "user-guide@spendwise.dev";
export const DEMO_PASSWORD = "SpendWise-Guide-2026";
export const DEMO_PROFILE = { firstName: "Minh", lastName: "Nguyễn", gender: "MALE", dob: "1995/06/15", nationality: "Vietnamese" };
export const COLLABORATOR_EMAIL = "collaborator@spendwise.dev";
export const COLLABORATOR_PROFILE = { firstName: "Lan", lastName: "Phạm", gender: "FEMALE", dob: "1998/03/10", nationality: "Vietnamese" };
export const JOURNAL_TITLE = "Weekend Getaways";
export const JOURNAL_CURRENCY = "VND";
```

- Produces in `e2e/helpers/auth.ts`:
  - `registerUser(request: APIRequestContext, email: string, password: string): Promise<void>` — `POST /api/registration`, expect 201.
  - `completeProfileViaApi(request: APIRequestContext, email: string, password: string, profile: typeof DEMO_PROFILE): Promise<void>` — sign in via `POST /api/sessions` then `PATCH /api/me` with the profile, expect 2xx on both. (Payload keys: `firstName, lastName, gender, dob, nationality` per `UserProfileDto`.)
  - `ensureSignedIn(page: Page): Promise<void>` — `page.request.post("/api/sessions", { data: { email: DEMO_EMAIL, password: DEMO_PASSWORD } })` expect 201 (cookies land in the page's context), then `page.goto("/journals")` and expect the heading `Sổ chi tiêu của tôi`.
- Guide skeleton in `docs/user-guide.md`: title, short intro placeholder, TOC, and `## 1. Getting started` written for real (chapter 1 below). Later tasks append `## 2.` etc.

**Chapter 01 steps** (single `test("Chapter 1: Getting started", …)`; each line is one `test.step` title — the guide's step text; 📸 marks a `snap`):

1. "Open the landing page" — goto `/`; 📸 `landing-page` (fullPage).
2. "Register an account via the API" — `registerUser(request, DEMO_EMAIL, DEMO_PASSWORD)`; guide renders the `POST /api/registration` curl; no screenshot.
3. "Open the sign-in page" — click through from landing (link `Đăng nhập` in top nav) or goto `/auth/sign-in`; 📸 `sign-in-page`.
4. "Try a wrong password" — fill `Email`/`Mật khẩu` (placeholder `Nhập mật khẩu của bạn`) with a wrong password, click `Đăng nhập`; expect toast text `Cannot sign in: Email or password incorrect`; 📸 `sign-in-error`.
5. "Sign in with the demo account" — correct credentials; redirected to `/users/complete-profile`; expect `Edit Profile`; 📸 `complete-profile-form`.
6. "Complete the profile" — fill `First Name`/`Last Name`, `Gender` select `Male`, `Date of Birth` `1995/06/15`, `Nationality` `Vietnamese`, click `Save Profile`; lands on `/journals`; expect heading `Sổ chi tiêu của tôi`; 📸 `first-sign-in-lands-on-journals`.
7. "Sign out" — top nav `Đăng xuất`; expect `Đăng nhập vào SpendWise` again; 📸 `signed-out`.

Note: `.env` sets no `NEXT_PUBLIC_SSO_PROVIDER`, so no Google button renders — the guide's SSO note goes to "What's coming" only.

- [ ] **Step 1: Write `demo-data.ts` + `auth.ts`** as specified above.
- [ ] **Step 2: Write the spec** with the 7 steps above; header comment `// Chapter 1 of docs/user-guide.md — onboarding`.
- [ ] **Step 3: Run chapters 01 + smoke** — `pnpm exec playwright test e2e/smoke.spec.ts e2e/user-guide/01-onboarding.spec.ts`; iterate selectors until green (guide-sign labels are listed above; date fields are `DateInput` text inputs typed as `yyyy/MM/dd`).
- [ ] **Step 4: Verify screenshots** — 6 PNGs exist under `docs/user-guide/screenshots/`, non-empty.
- [ ] **Step 5: Write the guide skeleton + chapter 1** — each numbered step: the step title as text, screenshot(s) embedded with relative links `screenshots/01-onboarding-01-landing-page.png`, Vietnamese label + English gloss where useful, the registration curl in step 2. End the chapter with: "The specs behind this chapter: `e2e/user-guide/01-onboarding.spec.ts`."
- [ ] **Step 6: Lint, commit**

```bash
git add e2e/helpers/auth.ts e2e/helpers/demo-data.ts e2e/user-guide/01-onboarding.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): getting-started chapter with playwright trace"
```

---

### Task 5: Chapter 02 — journals

**Files:**
- Create: `e2e/user-guide/02-journals.spec.ts`
- Modify: `docs/user-guide.md` (append `## 2. Create a finance journal`)

**Interfaces:** Consumes `ensureSignedIn`, `JOURNAL_TITLE`, `JOURNAL_CURRENCY`, `snap`.

**Steps:**
1. "Open the journals page" — `ensureSignedIn(page)`; 📸 `journals-empty` (empty-state text `Chưa có sổ chi tiêu nào...`).
2. "Start creating a journal" — click `Tạo sổ chi tiêu mới`; 📸 `new-journal-dialog`.
3. "Create the Weekend Getaways journal" — `Tên sổ chi tiêu` = `Weekend Getaways`, `Tiền tệ` select `VND`, click `Tạo sổ chi tiêu`; expect card `Weekend Getaways` and toast `Successfully created journal!`; 📸 `journal-created`.
4. "Open the journal" — click the card; expect the three tabs `Giao dịch` / `Tài khoản` / `Quyền truy cập` and empty-state `Chưa có giao dịch nào...`; 📸 `journal-detail-empty`.

- [ ] **Step 1: Write the spec** (4 steps above; `test("Chapter 2: Create a finance journal", …)`).
- [ ] **Step 2: Run chapters 01–02** — `pnpm exec playwright test e2e/smoke.spec.ts e2e/user-guide/01-onboarding.spec.ts e2e/user-guide/02-journals.spec.ts`; iterate to green.
- [ ] **Step 3: Verify screenshots** (4 PNGs `02-journals-*`).
- [ ] **Step 4: Append guide section 2** — same format as chapter 1 (step titles, screenshots, spec link).
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/02-journals.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): journals chapter with playwright trace"
```

---

### Task 6: Chapter 03 — accounts

**Files:**
- Create: `e2e/user-guide/03-accounts.spec.ts`
- Modify: `docs/user-guide.md` (append `## 3. Set up your accounts`)

**Interfaces:** Consumes helpers as before. Produces (state later chapters rely on): four linked accounts in the journal — Cash `Ví tiền mặt`, Debit `VCB Debit` (bank `Vietcombank`, last4 `1234`), Credit `Techcombank Visa` (bank `Techcombank`, last4 `5678`, statement day `5`, grace period `25`, credit limit `20000000`, expiration `2027/12/31`), Loan `Home Loan` (bank `BIDV`, original amount `500000000`, start `2026/01/01`, end `2031/01/01`).

**Steps:**
1. "Open the accounts page" — top nav `Tài khoản tiêu dùng`; expect heading `Tài khoản của tôi`; 📸 `accounts-empty`.
2. "Create the cash wallet" — `Tạo tài khoản mới` → type select `Tiền mặt`, `Tên tài khoản` = `Ví tiền mặt`, `Lưu tài khoản`; 📸 `cash-created`. (Guide notes: one cash account per user.)
3. "Create the VCB debit card" — type `Thẻ ghi nợ`, name `VCB Debit`, `Ngân hàng` = `Vietcombank`, `4 số cuối` = `1234`; 📸 `debit-created`.
4. "Create the Techcombank Visa credit card" — type `Thẻ tín dụng`, name `Techcombank Visa`, bank `Techcombank`, last4 `5678`, `Ngày sao kê` = `5`, `Số ngày miễn lãi` = `25`, `Hạn mức tín dụng` = `20000000`, expiration `2027/12/31`; 📸 `credit-form`, `credit-created`.
5. "Create the home loan" — type `Khoản vay`, name `Home Loan`, bank `BIDV`, `Số tiền gốc` = `500000000`, `Ngày bắt đầu vay` = `2026/01/01`, `Ngày kết thúc vay` = `2031/01/01`; 📸 `loan-created`.
6. "See all four accounts" — 📸 `accounts-all`.
7. "Open the credit card's detail page" — account menu `Xem` → expect `Tổng quan chi tiêu` and empty texts `Chưa có chi tiêu nào được ghi nhận.`; 📸 `credit-detail-empty`.
8. "Edit the debit card" — menu `Chỉnh sửa` → change `Ngân hàng` to `Vietcombank North`, save; 📸 `debit-edited`.
9. "Deactivate and reactivate the loan" — toggle the account's active switch; expect `Không hoạt động` state/tab then reactivate; 📸 `loan-deactivated`.
10. "Link accounts into the journal" — journal → tab `Tài khoản` → `Liên kết tài khoản` → link each of the four; 📸 `journal-accounts-linked`.
11. "Unlink and delete a spare account" — create spare debit `Old Card` (bank `Vietcombank`, last4 `9999`), link it into the journal, then unlink (menu `Hủy liên kết` — succeeds, no transactions), then delete it from the accounts page (confirm `Có`); 📸 `spare-unlinked`, `spare-deleted`.

- [ ] **Step 1: Write the spec** (11 steps). Account form labels come from `accountLabels.vi` (`src/modules/accounts/presentation/labels.ts`); form structure in `src/modules/accounts/presentation/components/account-form.tsx` (type select drives conditional fields).
- [ ] **Step 2: Run chapters 01–03**; iterate to green.
- [ ] **Step 3: Verify screenshots** (14 PNGs `03-accounts-*`).
- [ ] **Step 4: Append guide section 3**, ending with the spec link.
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/03-accounts.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): accounts chapter with playwright trace"
```

---

### Task 7: Chapter 04 — transactions

**Files:**
- Create: `e2e/user-guide/04-transactions.spec.ts`
- Modify: `docs/user-guide.md` (append `## 4. Record transactions`)

**Interfaces:** Produces (state later chapters rely on): current-month transactions — `Team dinner` (later renamed `Team dinner & karaoke`) EXPENSE 1,200,000 today on `Techcombank Visa`, tag `food-drink`, note `Monthly team dinner`; `Coffee beans` EXPENSE 250,000 today on `Ví tiền mặt`, tag `food-drink`; `Freelance payment` INCOME 5,000,000 today on `VCB Debit`, tag `income`; previous-month `November groceries` EXPENSE 2,300,000 on the 20th of the previous month on `Techcombank Visa`, tag `groceries`.

**Steps:** (transaction dialog: type radio `Chi tiêu`/`Thu nhập`, `Tiêu đề`, `Số tiền` number input, `Ngày` DateInput, `Quỹ` category select — stays empty this chapter, `Người thanh toán` select `Minh Nguyễn (user-guide@spendwise.dev)` — the account select unlocks after picking payer, `Nhãn` MultiSelect, `Ghi chú` textarea, submit `Lưu giao dịch`; row commands via the `…` dropdown menu: `Chi tiết` / `Chỉnh sửa` / `Tạo bản sao` / `Xóa`)

1. "Open the transactions tab" — 📸 `transactions-empty` (`Chưa có giao dịch nào...`).
2. "Create the Team dinner expense" — new tag `food-drink` via MultiSelect: type `food-drink`, click `Add "food-drink" to list`; note `Monthly team dinner`; 📸 `new-transaction-dialog`, then toast `Tạo giao dịch thành công!` then 📸 `team-dinner-created`.
3. "Create the Coffee beans expense" — 250,000, `Ví tiền mặt`, existing tag `food-drink`; 📸 `coffee-created`.
4. "Record freelance income" — type `Thu nhập`, 5,000,000, `VCB Debit`, new tag `income`; 📸 `income-created`.
5. "Record last month's groceries" — date = 20th of previous month (`yyyy/MM/dd` typed), 2,300,000, `Techcombank Visa`, new tag `groceries`; 📸 `backdated-created`.
6. "Browse to the previous month" — click the month-back control in the `Tổng kết thanh toán` card; only `November groceries` visible; 📸 `previous-month`; navigate forward again.
7. "Search transactions by title" — type `coffee` in `Tìm kiếm...`; only the coffee row; 📸 `search-filtered`; clear the search.
8. "Filter by account" — `Lọc theo tài khoản` popover → radio `Ví tiền mặt`; only the coffee row; 📸 `account-filtered`; clear.
9. "View a transaction's details" — row menu `Chi tiết`; 📸 `view-dialog`; close.
10. "Edit the Team dinner transaction" — menu `Chỉnh sửa`, title → `Team dinner & karaoke`, save; 📸 `edit-dialog`, `edited-row`.
11. "Duplicate a transaction" — menu `Tạo bản sao` on the edited row, submit; two identical rows; 📸 `duplicate-created`.
12. "Delete the duplicate" — menu `Xóa` → dialog `Xác nhận xóa giao dịch` → `Có, xóa giao dịch`; back to one row; 📸 `delete-confirm`, `after-delete`.
13. "Deleting an in-use account is refused" — accounts page → delete `Techcombank Visa` → expect error toast containing `Tài khoản này vẫn đang được một sổ chi tiêu sử dụng`; 📸 `delete-refused`.
14. "Unlinking an in-use account is refused" — journal → `Tài khoản` tab → unlink `Ví tiền mặt` → error toast (`accountAlreadyInUse` message); 📸 `unlink-refused`.

- [ ] **Step 1: Write the spec** (14 steps; compute "today"/"previous month 20th" with luxon at runtime).
- [ ] **Step 2: Run chapters 01–04**; iterate to green.
- [ ] **Step 3: Verify screenshots** (18 PNGs `04-transactions-*`).
- [ ] **Step 4: Append guide section 4**, spec link at the end.
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/04-transactions.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): transactions chapter with playwright trace"
```

---

### Task 8: Chapter 05 — spending categories

**Files:**
- Create: `e2e/user-guide/05-spending-categories.spec.ts`
- Modify: `docs/user-guide.md` (append `## 5. Budget with spending categories`)

**Steps:** (card `Quỹ chi tiêu`, button `Thêm quỹ`, dialog fields `Tên quỹ` / `Hạn mức`, submit `Lưu quỹ`, `Còn lại` remaining text)

1. "See the empty spending categories card" — 📸 `categories-empty` (`Chưa có quỹ chi tiêu nào.`).
2. "Create the Food & Drinks category" — name `Food & Drinks`, limit `2000000`; card appears with full budget remaining; 📸 `add-category-dialog`, `category-created`.
3. "Assign the category to a transaction" — edit `Team dinner & karaoke` → `Quỹ` select → `Food & Drinks` → save; 📸 `category-assigned`.
4. "Watch the progress bar track spending" — category card shows 1,200,000 of 2,000,000 spent (60 %, yellow band) and `Còn lại` 800,000; 📸 `category-progress`.
5. "Delete the category" — category menu `Xoá`; the transaction survives, unassigned; 📸 `category-deleted`.

- [ ] **Step 1: Write the spec** (5 steps).
- [ ] **Step 2: Run chapters 01–05**; iterate to green.
- [ ] **Step 3: Verify screenshots** (6 PNGs).
- [ ] **Step 4: Append guide section 5**, spec link; note the limit colors (green <60 %, yellow <80 %, red ≥80 %) and that periods are monthly (per Business.md 🚧 non-monthly).
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/05-spending-categories.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): spending categories chapter with playwright trace"
```

---

### Task 9: Chapter 06 — repayments

**Files:**
- Create: `e2e/user-guide/06-repayments.spec.ts`
- Modify: `docs/user-guide.md` (append `## 6. Pay off card dues`)

**Steps:** (dues card `Các khoản đến hạn`; the closed previous-month statement of `Techcombank Visa` shows 2,300,000 owed with its due date; payoff button `Thanh toán`; dialog titled `Payment info` — English, see `repayment-form.tsx` — fields `Date`, `Paid by`, `Account`, submit `Submit`)

1. "See the upcoming credit card due" — transactions tab; expect a due row for the previous statement period with `Đã chi:` ≈ 2,300,000; 📸 `upcoming-due`.
2. "Start the payoff" — `Thanh toán`; 📸 `repayment-dialog`.
3. "Submit the payment" — date today, `Paid by` = `Minh Nguyễn`, `Account` = `Ví tiền mặt`, `Submit`; expect toast `Successfully paid off!` and the row marked `Đã thanh toán`; 📸 `due-paid-off`.

- [ ] **Step 1: Write the spec** (3 steps).
- [ ] **Step 2: Run chapters 01–06**; iterate to green.
- [ ] **Step 3: Verify screenshots** (3 PNGs).
- [ ] **Step 4: Append guide section 6** — explain the semantics honestly: the repayment amount is auto-computed from the statement window (statement day 5 → period), recorded per statement period; no edit/delete of repayments yet (Business.md 🚧).
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/06-repayments.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): repayments chapter with playwright trace"
```

---

### Task 10: Chapter 07 — access (collaborators)

**Files:**
- Create: `e2e/user-guide/07-access.spec.ts`
- Modify: `docs/user-guide.md` (append `## 7. Share the journal`)

**Interfaces:** Consumes `COLLABORATOR_EMAIL`, `COLLABORATOR_PROFILE`, `completeProfileViaApi`.

**Steps:**

0. Setup (not a guide step; a `test.step` titled "Register the second demo user via the API" is fine and traceable): `registerUser` + `completeProfileViaApi` for the collaborator.
1. "Open the Access tab" — journal → tab `Quyền truy cập`; owner listed; 📸 `access-owner-only`.
2. "Invite a collaborator" — `Mời` → email `collaborator@spendwise.dev` → `Chia sẻ`; toast `Collaborator invited successfully!`; list shows `Lan Phạm (collaborator@spendwise.dev)`; 📸 `collaborator-invited`.
3. "Remove the collaborator" — trash icon → confirm `Có, xóa quyền truy cập`; 📸 `collaborator-removed`.

- [ ] **Step 1: Write the spec** (setup + 3 steps).
- [ ] **Step 2: Run chapters 01–07**; iterate to green.
- [ ] **Step 3: Verify screenshots** (3 PNGs).
- [ ] **Step 4: Append guide section 7** — note invitees must already be registered; the UI grants write access (read-only exists API-only, → appendix).
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/07-access.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): journal sharing chapter with playwright trace"
```

---

### Task 11: Chapter 08 — reporting

**Files:**
- Create: `e2e/user-guide/08-reporting.spec.ts`
- Modify: `docs/user-guide.md` (append `## 8. Read your summaries`)

**Steps:**
1. "Read the journal's monthly summary" — `Tổng kết thanh toán` card: `Tổng chi tiêu` = 1,450,000 (1,200,000 + 250,000; income excluded), month-over-month change vs. the previous month's 2,300,000, `Hạng mục chi tiêu nhiều nhất` with `food-drink`, `Phân bổ theo tài khoản` chart; 📸 `monthly-summary`.
2. "See the usage breakdown" — `Đã tiêu (<current month>)` card rows per account; 📸 `usage-breakdown`.
3. "Review account summaries on the accounts page" — accounts page shows spent-this-month on each card; 📸 `accounts-summaries`.
4. "Revisit the credit card's detail page" — `Tổng quan chi tiêu` now shows monthly usage with `Đã tiêu: 6%` (1.2 M of 20 M limit) and the paid-off statement; 📸 `credit-detail-updated`.

- [ ] **Step 1: Write the spec** (4 steps; assert the formatted total via the rendered string, not float math).
- [ ] **Step 2: Run chapters 01–08**; iterate to green.
- [ ] **Step 3: Verify screenshots** (4 PNGs).
- [ ] **Step 4: Append guide section 8** — plus a pointer that a global dashboard is planned (Business.md 🚧) and where summaries live today.
- [ ] **Step 5: Lint, commit**

```bash
git add e2e/user-guide/08-reporting.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): reporting chapter with playwright trace"
```

---

### Task 12: Chapter 09 — API appendix (executed)

**Files:**
- Create: `e2e/user-guide/09-api-appendix.spec.ts`
- Modify: `docs/user-guide.md` (append `## 9. Appendix: API-only features`)

**Steps** (all via the `request` fixture — cookie jar persists after the sign-in POST; the guide shows each as a curl plus the captured response body):
1. "Sign in via the API" — `POST /api/sessions` `{email, password}` → 201.
2. "Create a scratch journal via the API" — `POST /api/journals` `{ "title": "API Scratch Pad", "currency": "VND" }` → 201, keep `data.id`.
3. "Rename the scratch journal" — `PUT /api/journals/{id}` `{ "title": "API Scratch Pad (renamed)" }` → 200.
4. "Archive the scratch journal" — `POST /api/journals/{id}/archive` → 200.
5. "Confirm archived journals refuse new transactions" — `POST /api/journals/{id}/transactions` with a minimal body → expect the error envelope (archived-journal error `TX-001`); capture the response for the guide.
6. "Unarchive the scratch journal" — `DELETE /api/journals/{id}/archive` → 200.
7. "Delete the scratch journal" — `DELETE /api/journals/{id}` → 204.
8. "Fetch the aggregated journal report" — `POST /api/journals/{demoJournalId}/aggregate` `{ "journalId": "<id>", "month": "<current yyyyMM>", "today": "<today ISO date>" }` → 200; capture `journalSummary.totalSpent` 1,450,000 for the guide.

The demo journal id comes from `GET /api/journals/[id]`… simplest: after `ensureSignedIn`-equivalent API sign-in, `page` is not needed; read the journal list from the API used by the layout — use `POST /api/journals/list`? It is an empty stub. Instead navigate: sign in via `page.request`, `page.goto("/journals")`, read the journal card href (`/journals/<id>`) from the DOM. Keep that as an unnumbered setup step ("Find the demo journal id from the journals page").

- [ ] **Step 1: Write the spec** (setup + 8 steps; no screenshots — the guide renders requests/responses as code blocks).
- [ ] **Step 2: Run chapters 01–09** (full suite); iterate to green.
- [ ] **Step 3: Append guide section 9** — curl per step with the captured response snippet; cross-link registration curl from chapter 1; note read-only collaborator permission exists via the API (`POST /api/journals/{id}/collaborators` with `permission: "read"` — the UI always sends write).
- [ ] **Step 4: Lint, commit**

```bash
git add e2e/user-guide/09-api-appendix.spec.ts docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): executed api appendix with playwright trace"
```

---

### Task 13: Guide front matter, coverage check, final verification

**Files:**
- Modify: `docs/user-guide.md` (intro, TOC, "What's coming", "Regenerating this guide")

- [ ] **Step 1: Write the front matter** — intro (what SpendWise is; link to `Business.md` for full feature status), a note that the UI is Vietnamese with English glosses, one line explaining the amber highlight boxes ("they mark the exact control each step interacts with"), TOC linking the 9 sections.
- [ ] **Step 2: Write "What's coming"** — the 🚧 list from Business.md (approval workflow, audit history, richer filters, SaveVault, notifications, CSV export, dashboard page, SSO) in one short paragraph each.
- [ ] **Step 3: Write "Regenerating this guide"** — `pnpm test:e2e` boots a throwaway Postgres + dev server on port 3100, replays every journey, and rewrites `docs/user-guide/screenshots/`; commit the regenerated images when the UI changes.
- [ ] **Step 4: Coverage cross-check** — for every ✅ and 🔌 bullet in `Business.md` use cases, confirm a guide section (or a note in a section) covers it. Fix gaps by editing guide prose (and, if a flow is genuinely missing from the specs, add the step — not by weakening the doc).
- [ ] **Step 5: Image-link verification** — extract every `screenshots/…png` link from `docs/user-guide.md` and assert each file exists and is non-empty (one-off shell loop is fine). Open 2–3 of the annotated shots visually to confirm the amber highlight box lands on the intended element (the Task 3 smoke proves the pipeline mechanically; this is a human sanity pass).
- [ ] **Step 6: Full clean run**

Run: `pnpm test:e2e && pnpm lint && pnpm test`
Expected: all 10 spec files green; every screenshot regenerated; lint clean; jest ~253 tests, nothing from `e2e/`; no leftover process/dir per Task 3's teardown checks.

- [ ] **Step 7: Commit**

```bash
git add docs/user-guide.md docs/user-guide/screenshots
git commit -m "docs(user-guide): complete user guide with front matter"
```

---

## Self-review notes (resolved while writing)

- Spec coverage: every design-doc goal maps to a task — annotated screenshots (`snap` + `sharp`, per-chapter targets convention, smoke-exercised in Task 3), throwaway DB (Tasks 2–3), chapters 01–09 (Tasks 4–12), appendix executed (Task 12), verification criteria (Task 13 + per-task runs). The design's "left to the builder" items are all pinned: credentials (Task 4 `demo-data.ts`), jest ignore (Task 1), toast timing (assert-before-snap in step lists), embedded-postgres version (Task 1), selectors (label strings inlined per chapter).
- Ordering: accounts before transactions (design correction); in-use-refusal demos only after transactions exist (Tasks 6→7); repayments need a closed prior statement period — hence the backdated `November groceries` transaction in Task 7, which also powers the month-navigation and reporting steps.
- Type consistency: `ThrowawayDb` (Task 2) consumed by Task 3's global setup; `snap` signature identical in every chapter task; `demo-data.ts` names used in Tasks 4, 7, 10, 12.
