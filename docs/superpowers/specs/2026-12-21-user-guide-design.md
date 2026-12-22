# Playwright-driven user guide design

Date: 2026-12-21
Status: awaiting approval

## Intent and why

SpendWise's only user-facing documentation is the landing page's four-card
overview. Business.md now records exactly which use cases are built (✅),
API-only (🔌) and planned (🚧) — and it needs a comprehensive user guide that
matches it, with real screenshots. To keep the guide truthful, it is produced
by Playwright driving the real local app: every documented journey is executed
as a script against a throwaway `pnpm dev` + throwaway Postgres instance,
screenshots are captured at each step, and the scripts stay in the repo as the
seed of a future e2e suite. The scripts are the traceability: each numbered
guide step maps 1:1 to a `test.step()` in a spec file.

## Goals

- `docs/user-guide.md`: a comprehensive English Markdown guide covering every
  ✅ and 🔌 use case in Business.md, organized as chapters, with an appendix
  of curl examples for the 🔌 API-only features (registration, journal
  edit/archive/delete, aggregate).
- Screenshots captured by Playwright from the running app, saved under
  `docs/user-guide/screenshots/`, embedded at the step they illustrate.
  Action screenshots are **annotated**: a rounded highlight box (outline + soft
  fill) is drawn onto the image marking the element(s) the step interacts
  with, so a reader sees exactly where to click or type. Highlights are
  composited onto the captured PNG afterwards (SVG overlay via `sharp`) — the
  app's DOM is never mutated by the screenshot tooling.
- Playwright infrastructure kept in the repo: `@playwright/test` as a
  devDependency, `playwright.config.ts`, specs under `e2e/user-guide/`, shared
  helpers under `e2e/helpers/`.
- One spec file per guide chapter; every `test.step()` title equals the
  guide's step text, so the spec file is the executable version of the
  chapter (and later becomes the e2e test with assertions added).
- Test data created through real paths: the demo account via
  `POST /api/registration` (the sign-up UI is disabled — the guide documents
  registration as an API call), a second registered user for the collaborator
  flow, and journal/accounts/transactions/categories created through the UI by
  the scripts themselves.
- Fully self-contained and rerunnable: `pnpm exec playwright test` starts an
  ephemeral throwaway Postgres (real binaries via `embedded-postgres`, temp
  data dir, free port, wiped on shutdown), applies the Drizzle migrations to
  it, boots a dedicated `pnpm dev` server against it, runs the chapters, then
  tears everything down. No docker needed for the suite; the developer's
  docker DB and any running dev server are never touched.
- Guide language: English text. The app UI renders Vietnamese everywhere (the
  root layout hardcodes `I18nProvider language="vi"` and no toggle exists) —
  my call: accept this rather than touch app code. Screenshots show the
  Vietnamese UI; each step glosses the Vietnamese labels with their English
  equivalents from the existing labels files.

## Non-goals

- Annotating screenshots by injecting classes, styles or overlay elements
  into the running app — highlights live only in the saved PNG, so the app
  under test behaves exactly as a user would see it.
- CI wiring (GitHub Actions, shards, containers) — future work.
- Turning the specs into strict e2e assertions (locators stays loose but
  stable; each step asserts only what proves it worked: element visibility,
  toast text, updated list contents).
- Documenting 🚧 planned features beyond a short "What's coming" section that
  points at Business.md.
- Any change to application source code. Additions only: devDependencies
  (`@playwright/test`, `embedded-postgres`, `sharp`), Playwright config,
  `e2e/`, `docs/user-guide/`, and config-only edits to `package.json` (a
  `test` script exclusion / jest `testPathIgnorePatterns` so `pnpm test` does
  not pick up Playwright specs, plus `pnpm.onlyBuiltDependencies` for the
  embedded-postgres platform package's post-install script).

## Anti-goals

- Hand-edited or hand-captured screenshots that drift from what the scripts
  produce.
- Changing app behavior or styling to make screenshots prettier.
- Documenting anything the code does not do.

## Constraints

- pnpm only; no npm/yarn lockfiles.
- The suite runs against its own throwaway Postgres (`embedded-postgres`
  devDependency; its platform package needs a pnpm build-script approval via
  `pnpm.onlyBuiltDependencies` in `package.json` — config-only change). The
  developer's docker DB (port 54333) and its data are never touched by the
  suite.
- `embedded-postgres` runs real Postgres binaries with the standard wire
  protocol, so the app's `pg` Pool and Drizzle migrations work unchanged.
  Rejected alternatives: PGlite + socket server (single-connection database;
  its multi-client multiplexer has open bugs with pooled extended-query
  clients — exactly the `pg` Pool + Drizzle shape this app uses) and pg-mem
  (a Postgres emulator, not real Postgres — the app's schema, enums and SQL
  reporting views would break).
- The repo has uncommitted in-flight work (`src/db/connection-url*`,
  `drizzle.config.ts`, `src/db/index.ts`, `transactions.csv`) — do not touch,
  reformat, or commit it with this work; keep commits focused.
- `.env*` is gitignored and stays that way: the suite passes its throwaway
  `DATABASE_URL` (and demo credentials) explicitly as process env to the
  servers it spawns; both Next.js env loading and `dotenv` leave existing
  process env vars alone, so `.env` values never override them.
- TypeScript strict; ESLint must pass for new files.

## Approaches

1. **`@playwright/test` specs (chosen).** Each journey is a `test` whose
   `test.step()` calls are the guide steps; screenshots via a `snap(page,
   name)` helper. Pros: single source of truth, steps are already e2e-shaped
   (assertions can be tightened later), Playwright handles browsers/retries.
   Cons: adds a devDependency — acceptable, it's the point.
2. Plain Playwright-library Node scripts. Simpler, but no step structure, no
   runner, and a rewrite later to become e2e tests — rejected (the user
   explicitly wants future e2e reuse).
3. Codegen recording + manual cleanup. Fast capture, but brittle selectors
   and no structure — rejected.

## Parts

### Playwright wiring

- `playwright.config.ts` at the repo root: chromium only; `baseURL
  http://localhost:3100` (a dedicated port, so the suite never collides with
  a dev server the developer happens to have running on 3000); viewport
  1280×800 (readable at guide width); `workers: 1`, `fullyParallel: false`,
  `retries: 0` — chapters depend on data created by earlier chapters (through
  the app, not shared memory), so order matters and file names are prefixed
  `01-` … `09-` to encode it.
- Lifecycle lives in `e2e/global-setup.ts` / `e2e/global-teardown.ts` (not
  Playwright's `webServer`, which starts before `globalSetup` and therefore
  before the throwaway DB exists). Setup, in order: start `embedded-postgres`
  on a free port with a fresh temp data dir and `persistent: false`; apply
  the Drizzle migrations (`drizzle-kit migrate` spawned with the throwaway
  `DATABASE_URL` in its env); spawn `pnpm dev` on port 3100 with the same
  `DATABASE_URL`; poll until the app answers; warm the routes the first
  chapter hits (turbopack compiles on demand). Teardown: kill the dev server,
  stop Postgres (which wipes its temp dir), fail loudly if anything leaks.
- Screenshot helper `e2e/helpers/snap.ts`: saves to
  `docs/user-guide/screenshots/<chapter>-<nn>-<slug>.png` (flat, numbered,
  stable names so the guide links never rot between runs). Signature:
  `snap(page, chapter, step, slug, opts?: { fullPage?: boolean; targets?:
  Locator | Locator[] })`. With `targets`: scroll each into view, read
  `boundingBox()`, capture the viewport, then composite an SVG overlay with
  `sharp` — a rounded rect per target (4px amber `#f59e0b` stroke, 12% amber
  fill, 6px padding), plus numbered badges when several targets are given.
  A null/degenerate bounding box downgrades that target (warn + skip), never
  fails the run. `fullPage` and `targets` are mutually exclusive.

### Chapters (specs) and guide sections

Order matters: transactions require a linked source account, so accounts
come before transactions; spending-category progress and card dues need
transactions to exist, so they follow. (Chapter order corrected after the
builder review — the original draft had transactions before accounts, which
the transaction form's required-account field makes impossible without an
inline account hack.)

1. `01-onboarding.spec.ts` — landing page, sign in (including wrong-password
   error state), complete-profile redirect and form, sign out.
2. `02-journals.spec.ts` — create a journal (title + currency), see it in the
   list, open it.
3. `03-accounts.spec.ts` — create cash/debit/credit/loan accounts, edit,
   deactivate, clean-delete an unlinked spare account, link/unlink into the
   journal, open an account detail page.
4. `04-transactions.spec.ts` — create expense and income transactions with
   tags (auto-create), note and spending category; edit; duplicate; delete;
   search by title; browse months; filter by account. At the end, once
   transactions exist: the "refused while in use" demonstrations (deleting an
   account that has transactions; unlinking it from the journal) — these
   cannot run in chapter 03 because nothing references the accounts yet.
5. `05-spending-categories.spec.ts` — create a category with a monthly limit,
   watch the progress bar track the transactions from chapter 04, delete it.
6. `06-repayments.spec.ts` — view upcoming credit dues, pay one off, see it
   marked paid.
7. `07-access.spec.ts` — invite the second demo user by email, see them as
   collaborator, remove them.
8. `08-reporting.spec.ts` — journal monthly summary (total spent, change,
   top tags, per-account chart), account summaries.
9. `09-api-appendix.spec.ts` — the 🔌 API-only features, executed for truth
   rather than illustrative text: sign in via `POST /api/sessions`, register
   the second demo user, journal edit/archive/unarchive/delete, aggregate —
   all against a throwaway **scratch journal** the spec creates each run, so
   the destructive examples are real yet the demo dataset survives every
   run. The guide's appendix shows the equivalent curl for each executed
   request.

`docs/user-guide.md` mirrors these chapters: intro → what SpendWise is and
where the full feature status lives (Business.md) → setup (how an account is
created via the API, how to run the app) → the eight UI chapters → appendix
(executed curl equivalents for API-only features) → "What's coming" (planned,
from Business.md). Each step in a chapter shows the screenshot and, where
useful, the exact Vietnamese label + English gloss.

### Test data strategy (my calls)

The throwaway Postgres makes **every run a fresh demo state**, which settles
the builder-review rerun questions by construction:

- Fixed demo credentials (e.g. `user-guide@spendwise.dev` — final choice left
  to the builder after checking the `Email`/`Password` value-object rules).
  The DB starts empty each run, so the registration step never hits a
  duplicate email and every journey — including the once-per-account
  complete-profile redirect — genuinely executes on every run. No
  skip-if-complete logic, no verify-then-reuse, no reset notes.
- A second fixed user for the collaborator chapter, registered the same way
  each run.
- The appendix's destructive API examples (journal edit/archive/unarchive/
  delete) still run against a **scratch journal** the spec creates via the
  API and deletes at the end: the run is throwaway anyway, but this keeps
  chapter 09 self-contained — it can run alone or in any order without
  eating the demo journal that chapters 02–08 built.
- Seed content (journal, accounts, transactions) is created through the UI by
  the specs themselves — the guide then documents exactly what the reader
  sees.

## What's left to the builder

- Exact selectors per form/dialog, derived from the rendered Vietnamese
  labels (labels files carry both `en` and `vi` strings).
- Final demo credentials satisfying the `Email`/`Password` value objects.
- Pin the `embedded-postgres` version (latest stable major; the Postgres
  major need not match the docker dev DB — the migrations are plain DDL).
- Whether jest currently would pick up `e2e/` (check `jest.config.ts`), and
  the minimal ignore change if so.
- Full-page vs viewport screenshots per step, and catching toasts before they
  auto-dismiss (sonner).
- Any wording polish in the guide itself.

## Verification

- `pnpm lint` passes; `pnpm test` still passes (and does not execute `e2e/`).
- A full `pnpm exec playwright test` run boots the throwaway DB + dev server,
  executes every journey (each run is fresh demo state, so every screenshot
  regenerates on every run), and leaves no processes or temp dirs behind. No
  broken image links in `docs/user-guide.md`.
- Every ✅/🔌 use case in Business.md is covered by a chapter or the API
  appendix (checked against the updated use-case list).
