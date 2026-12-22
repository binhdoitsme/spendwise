# AGENTS.md

SpendWise is a finance-journal web app: users keep shared ledgers ("journals") of transactions, accounts, tags, repayments and spending limits. `Business.md` holds the product glossary and use cases; read it before modelling new concepts, and use its terminology in code and UI.

## Stack

- **Framework:** Next.js 16 (App Router) + React 19 + TypeScript (`strict: true`).
- **Styling/UI:** Tailwind CSS v4 (CSS-first config in `src/app/globals.css`), shadcn/ui (`components.json`: new-york style, stone base, lucide icons), Radix primitives.
- **Data:** PostgreSQL via Drizzle ORM (`node-postgres`); Dexie (IndexedDB) as the client-side offline cache.
- **Auth:** JWT access/refresh tokens in httpOnly cookies (`jose`), bcrypt password hashing.
- **Utilities:** `luxon` for dates, `zod` + `react-hook-form` for forms, `axios` for client HTTP, `sonner` for toasts.
- **Tests:** Jest (`next/jest`, jsdom) + Testing Library.

## Commands

Use **pnpm** (`pnpm-lock.yaml` / `pnpm-workspace.yaml` are committed; do not add npm or yarn lockfiles).

```bash
pnpm dev             # next dev --turbopack
pnpm build           # next build
pnpm lint            # eslint .
pnpm test            # jest
pnpm test:coverage   # jest --coverage
pnpm test:e2e        # Playwright user-guide suite: replays docs/user-guide chapters and rewrites screenshots (throwaway Postgres + dev server on :3100)
pnpm drizzle:generate  # generate a migration from schemas.ts changes
pnpm drizzle:up        # apply migrations
pnpm drizzle:down      # drizzle-kit drop
```

Local database: `docker compose up -d db` (Postgres on `localhost:5432`).

Environment variables are declared in `environment.d.ts` (`DATABASE_URL`, `BASE_SCHEMA`, `JWT_SECRET_KEY`, `JWT_EXPIRES_IN`, `USER_ID_HEADER`, `NEXT_PUBLIC_SSO_PROVIDER`, `NEXT_PUBLIC_BASE_URL`). `.env*` files are gitignored; never commit secrets or real credentials.

## Repository map

| Path | Contents |
| --- | --- |
| `src/app/` | Next.js App Router: pages, layouts, and REST route handlers under `src/app/api/` |
| `src/modules/<context>/` | One bounded context per folder: `domain/`, `application/`, `infrastructure/`, `presentation/`, plus `<context>.module.ts` composition root |
| `src/modules/shared/` | Cross-context building blocks: base errors/identifiers, shared domain types, DTOs, currencies, UI contracts |
| `src/components/ui/` | Generated shadcn/ui primitives |
| `src/components/common/` | App-wide React components (i18n provider, redirect helper) |
| `src/db/` | Connection pool (`index.ts`) and Drizzle migrations (`migrations/`) |
| `src/lib/` | Framework-agnostic helpers (`api-client.ts`, `utils.ts`) |
| `src/config/` | Runtime configuration (`appConfig.ts`) |
| `src/proxy.ts` | Request proxy (Next 16 middleware equivalent): auth gate + user header injection |

Existing bounded contexts: `accounts`, `aggregations`, `auth`, `journals`, `reports`, `shared`, `spending-categories`, `users`.

## Architecture: modular monolith with DDD layering

Every feature lives in a module with four layers and a composition root:

```
src/modules/<context>/
  domain/            # entities, value objects, domain errors, repository interfaces, domain services
  application/       # use-case services, DTOs + mappers, contracts (ports)
  infrastructure/    # Drizzle schemas/repositories/mappers, external adapters
  presentation/      # API client wrappers, React components, forms, labels, hooks, contexts
  <context>.module.ts  # wiring: provide<Context>Services(connectionPool = getDbConnectionPool())
```

Rules:

- **Dependency direction:** `presentation -> application -> domain`; `infrastructure -> domain/application`. Domain must not import Drizzle, Next.js, or React. (Exception: shared money/currency types currently live in `src/modules/shared/presentation/currencies.ts` and are imported by domain code; do not add new presentation dependencies to domain.)
- **Composition roots:** API routes and server pages call `provideXServices()` from `<context>.module.ts`. Repositories and adapters are constructed there, not inside services or handlers.
- **Cross-context access:** go through the other module's exported repository provider or an `application/contracts` port implemented under `infrastructure/external/`. Never reach into another module's `infrastructure/db` internals.
- **`src/app/` is a thin delivery layer:** route handlers parse HTTP, call a service, and format a response. Business rules belong in the module's domain/application layers.

## Domain layer conventions

- Entities have a **private constructor** and static factories: `create(...)`/`new(...)` for fresh instances, `restore({...})` for rehydration from persistence. `restore` props are typed with `ExcludeMethods<Entity>` from `@/types`.
- Identity fields are `readonly`; mutable state is changed through intention-revealing methods (`journal.addTags(...)`, `transaction.approve()`), and timestamps (`updatedAt`) are bumped there.
- **Identifiers are classes**, not raw strings: e.g. `JournalId extends UUIDIdentifier`, `TransactionId extends SnowflakeIdentifier`, `UserId`/`AccountId`/`SpendingCategoryId` in `shared/domain/identifiers.ts`. Read/write the primitive with `.value`, compare with `.equals()`. Services convert at boundaries with `new JournalId(id)`.
- Invariants are enforced in factories/constructors (throw `Error` or a domain error). Reuse `Email`, `Password` and other value objects from `shared/domain/value-objects.ts`.
- **Domain errors** live in `domain/errors.ts` as a const object:

  ```ts
  export const journalErrors = {
    archivedJournal: { code: "TX-001", message: "..." } as ApplicationError,
  } as const;
  ```

  Codes are `<MODULE-PREFIX>-<NNN>` (`ACC-`, `TX-`). Use `formatError(error, { key: value })` from `shared/base/errors.ts` for `{placeholder}` interpolation.
- **Money** is `MoneyAmount { amount, currency }` with `ISOCurrency` (currently `EUR | USD | VND`, see `shared/presentation/currencies.ts`). Never do currency math across different currencies.
- **Dates** are luxon `DateTime`, always in UTC (`DateTime.utc()`, `DateTime.fromJSDate(date, { zone: "utc" })`).
- Repository interfaces are abstract classes in `domain/repositories.ts` (e.g. `abstract class JournalRepository`), implemented in infrastructure.

## Application layer conventions

- Services are classes named `<Context>Service`/`<Context>Services` in `application/services/<name>.service.ts`, with repositories and ports injected through the constructor.
- Services orchestrate domain objects and return **DTOs**, never domain entities.
- **DTOs** are plain interfaces in `application/dto/dtos.types.ts`: string ids, ISO date strings, numbers, plain records. Mapping functions (`mapXToDto`) live in `application/dto/mappers.ts` and are often re-exported from `dtos.types.ts`.
- **Ports** for things a module needs from the outside world are abstract classes/interfaces in `application/contracts/` (`JournalAccountResolver`, `ITokenHandler`, ...), implemented in `infrastructure/external/`.

## Infrastructure conventions

- Each module has `infrastructure/db/schemas.ts`:

  ```ts
  const baseSchema = pgSchema(process.env.BASE_SCHEMA ?? "spendwise");
  export const journals = baseSchema.table("journals", { ... });
  ```

  Use `baseSchema.table/enum/view`, not bare `pgTable` (everything lives in the configured Postgres schema, default `spendwise`). Table variables are camelCase; column names are explicit snake_case (`journalId: text("journal_id")`). Declare Drizzle `relations()` for joins used by `db.query.*`.
- Repositories: `infrastructure/db/repositories/<entity>.repository.ts`, class `Drizzle<Entity>Repository implements <Entity>Repository`, constructor `(private readonly dbInstance: NodePgDatabase<typeof schema>)`. Use `dbInstance.query.*` for relational reads and `dbInstance.transaction(...)` for multi-table writes/upserts.
- Row <-> domain mapping lives in `infrastructure/db/mappers.ts` (`mapXToDomain`, `mapXFromDomain`). Infrastructure maps and persists; it does not contain business decisions.
- External adapters (`infrastructure/external/*.ts`) implement application contracts by delegating to another module's repository (e.g. `DrizzleJournalAccountResolver`).

## Presentation conventions

- **API clients:** `presentation/api/<name>.api.ts`, class `XApi extends ApiClientWrapper`, using `this.client` (axios, `withCredentials`) against `/api/...` routes and unwrapping `ResponseWithData<T>` (`response.data.data`).
- **Components:** function components in kebab-case files. Reuse `@/components/ui/*` shadcn primitives; add new primitives via the shadcn convention rather than hand-rolling equivalents. Client components start with `"use client"`.
- **Forms:** zod schema + inferred type in `presentation/components/forms.ts` (`journalFormSchema`, `JournalFormSchema`), rendered with `react-hook-form` + the `Form*` components.
- **i18n:** every user-visible string goes through a labels file: an `interface XLabels`, then `Record<Language, XLabels>` with both `en` and `vi`. Components take `language` or use `useI18n()`. Never hard-code English text in JSX when a labels file exists for that area.
- Shared client state goes in `presentation/contexts/` and reusable logic in `presentation/hooks/`.

## App Router / API conventions

- Route files mirror REST resources: `src/app/api/<resource>/route.ts`, nested resources as folders (`api/journals/[id]/transactions/[transactionId]/route.ts`).
- Handlers are named exports (`GET`, `POST`, `PATCH`, `DELETE`) and receive `NextRequest`. Dynamic segments are **async in Next 16**:

  ```ts
  export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
  ) {
    const journalId = (await params).id;
    ...
  }
  ```

- Get the caller with `getCurrentUserId(request.headers)` (`modules/auth/presentation/api/current-user.ts`). If the handler also needs email or other payload fields, parse the `X-User-ID` header JSON as `UserPayload`.
- Instantiate services per request: `const journalService = provideJournalServices();`
- **Responses** come from `src/app/api/api-responses.ts`:
  - success envelope `{ statusCode, data }` via `ok(data)` / `created(data)`, `noContent()` for 204
  - failure envelope `{ statusCode, message, error, data }` via `unauthorized()` / `notFound(...)`
  - catch service/domain errors and return `handleError(err, optionalMessage)` from `src/app/api/error-handler.ts`
- Add a `// METHOD /api/path -- short description` comment above each handler.
- **Pages:** prefer an async server component `page.tsx` that calls services and renders a client `content.tsx` with serializable props (see `src/app/accounts/page.tsx`, `src/app/journals/[id]/page.tsx`). `layout.tsx` holds metadata and providers. Purely interactive pages may be client components directly (e.g. `src/app/journals/page.tsx`).
- **Auth gate:** `src/proxy.ts` validates/refreshes the JWT cookies, injects the `X-User-ID` header, redirects unauthenticated page requests to `/auth/sign-in` and returns 401 for `/api/*`. Public paths are `/api/sessions`, `/auth`, `/api/registration`. Do not bypass it; don't duplicate token validation in handlers.
- Root providers (`AuthProvider`, `I18nProvider`, `LoaderProvider`, `TooltipProvider`, `Toaster`) are wired in `src/app/layout.tsx`.

## Database & migrations

- Drizzle discovers every `src/**/schemas.ts` (`drizzle.config.ts`), uses `casing: "snake_case"`, dialect `postgresql`, and schema `process.env.BASE_SCHEMA ?? "spendwise"`.
- Migrations live in `src/db/migrations/` as `NNNN_PascalCaseDescription.sql` plus `meta/NNNN_snapshot.json` and `meta/_journal.json`. Generate with `pnpm drizzle:generate`, commit the SQL **and** meta files together, apply with `pnpm drizzle:up`.
- Never edit an already-applied migration; add a new one.
- Reporting views are defined both in `schemas.ts` (`baseSchema.view(...).as(sql\`...\`)`) and in migrations; keep them in sync.

## Testing

- Jest is configured through `next/jest` with the `jsdom` environment (`jest.config.ts`).
- Colocate tests as `*.spec.ts` next to the code, especially domain logic. Follow `src/modules/journals/domain/journal.spec.ts` (plain Jest `describe`/`it`/`expect`, no DB).
- Add or update a spec whenever domain behaviour changes, then run `pnpm test` (and `pnpm lint`) before claiming completion.
- The user guide is executable: `e2e/user-guide/NN-*.spec.ts` holds one spec per guide chapter, and every guide step matches a `test.step` title in the matching spec. `e2e/helpers/snap.ts` captures the screenshots into `docs/user-guide/screenshots/` (shared by both guide editions). Run `pnpm test:e2e` after any UI change.

## Naming & formatting

- Files and folders: **kebab-case** (`account-form.tsx`, `journal.service.ts`, `dtos.types.ts`). Classes/types: PascalCase. Variables/functions: camelCase. Env-derived constants: UPPER_SNAKE (`ISO_CURRENCIES`).
- Suffix vocabulary: `XService`, `XRepository`, `XResolver`, `XDto`, `XSchema` (zod), `XLabels`, `xErrors`, `mapXToY`.
- Import via the `@/` alias (`@/modules/...`, `@/components/...`) across areas; relative imports (`../../domain/...`) within a module.
- 2-space indentation, double quotes, semicolons, trailing commas in multiline literals (see `.editorconfig`; there is no Prettier config, ESLint is the only committed formatter gate).
- TypeScript is strict: type the boundaries (DTOs, repository signatures, route bodies with `as X` casts after `request.json()`), avoid `any`, and keep `eslint-disable` comments narrow and justified.
- Prefer early returns, small functions, and `readonly` for identity fields.

## Skills (superpowers)

This workspace ships the Superpowers skill set. At the start of every task:

1. Invoke the `using-superpowers` skill and follow it. It requires checking for a matching skill **before** any response or action, including clarifying questions and codebase exploration.
2. If a skill might apply (even a 1% chance), invoke it. Announce "Using [skill] to [purpose]" and follow its instructions exactly; if it has a checklist, create a todo per item.
3. Process skills come first - `brainstorming` before building or planning something new, `systematic-debugging` before fixing a bug - then implementation skills.
4. Typical flow for non-trivial work: `brainstorming` -> `writing-plans` -> `executing-plans` (or `subagent-driven-development`), with `test-driven-development` while coding and `verification-before-completion` before claiming anything is done. Use `requesting-code-review` / `receiving-code-review` around review cycles, and `using-git-worktrees` when work needs isolation.

Do not skip a skill because the task looks simple. This AGENTS.md and direct user instructions take precedence over skills; only skip a skill workflow when the user explicitly says so.

## Engineering workflow for agents

1. **Read before writing:** inspect the whole module you are touching (domain -> application -> infrastructure -> presentation -> module wiring) plus its route/page callers; follow the nearest existing pattern.
2. **Respect the layering:** no Drizzle in domain/application, no React in domain/application, no business rules in route handlers or components.
3. **Reuse, don't reinvent:** existing helpers (`api-responses`, `error-handler`, identifier classes, `MoneyAmount`, `formatError`, `@/components/ui`) come first.
4. **Keep diffs focused:** do not reformat or rename unrelated code, do not move files without need, and do not delete unfamiliar work.
5. **Tests and checks:** `pnpm lint` and `pnpm test` must pass for the touched area; if you changed `schemas.ts`, generate and apply a migration.
6. **Commit style:** short conventional subjects (`feat: ...`, `fix: ...`) as seen in history; release commits are `Release vX.Y.Z (#PR)`.
7. **Never commit:** `.env*`, `node_modules`, `.next`, `coverage`, build output, or secrets.
8. **Tracking:** planned features go in `docs/upcoming-features.md` (next free `UF-NN` id) and confirmed bugs in `docs/known-issues.md` (next free `KI-NN` id); update them when something ships or is fixed. Keep the user guide (`docs/user-guide.md`, `docs/user-guide.vi.md`) free of planned/known-issue sections and of API or test-harness instructions.
9. **Ship features with their user guide:** every feature request (and every user-facing behaviour change, including bug fixes that change what users see) is not done until the user guide and its Playwright trace are updated and regenerated — see "Shipping a feature = shipping its user guide" below.

### Shipping a feature = shipping its user guide

Every feature request that changes what a user can see or do must land with these updates in the same change:

1. **Guide text, both editions:** update `docs/user-guide.md` (English) and `docs/user-guide.vi.md` (Vietnamese) — same structure, translated wording, shared screenshots. Add new steps (or a new chapter) with headings/anchors kept valid for the table of contents. Never add API walkthroughs or test-harness instructions to the guide.
2. **Playwright trace:** implement/extend the matching chapter spec under `e2e/user-guide/` with `test.step` titles equal to the new guide step headings, asserting the feature really works (including a toast check before screenshotting toasts) and capturing annotated screenshots via `snap(...)`. If the feature adds a chapter, add the next numbered spec file and chapter section in both editions.
3. **Regenerate assets and verify:** run `pnpm test:e2e` (rewrites `docs/user-guide/screenshots/`), then `pnpm lint` and `pnpm test`; commit the regenerated screenshots with the guide text. Keep `src/lib/user-guide.spec.ts` assertions in sync when guide structure changes.
4. **Status and tracking docs:** flip the matching use case in `Business.md` to ✅ (UI) or 🔌 (API-only); mark the `UF-NN` entry shipped/remove it from **Planned** in `docs/upcoming-features.md`; fix or remove the relevant `KI-NN` entry in `docs/known-issues.md` and drop any e2e workaround tied to it.
5. **If a new request is planned but not built yet:** record it in `docs/upcoming-features.md` (and note the limitation in `docs/known-issues.md` if it is a bug) instead of describing it in the user guide.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
