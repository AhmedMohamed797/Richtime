# Richtime handoff

## Current checkpoint

Phase 04.6 verified locally on 2026-12-12. Branch `backend-foundation` started clean at `41dd735` (04.5B). Linked local compact reads are active. The owner accepted the 68.99% read reduction and additional write I/O with both publication checks retained. Completion commit and Phase 05 await owner approval.

## What exists

Arabic RTL catalog for one future administrator: approximately 5,000 manually entered products and 15,000 image references. There is no checkout, order management, customer account or import feature. The frontend is a React/Vite/strict TypeScript shell with React Router, Tailwind, shadcn/ui, Lucide, Cairo, both brand logos and theme support. It does not consume catalog queries yet. The backend is Convex 1.51.2. npm, Vitest/convex-test and Playwright are in use. Convex Auth, Cloudinary, React Hook Form/Zod, Motion and Cloudflare Pages are later-phase tools; GitHub is the source host.

- Public queries: `categories.listPublic`, `categories.getBySlug`, `products.listLatest`, `products.listByCategory`, `products.listOffers`, `products.getBySlug`, `products.listRelated`, `products.getByIds`, `products.searchByName`, `settings.getPublic` and constant `health.ping`.
- Internal domain writes only: `catalog.saveProduct`, `deleteProduct`, `saveCategory`, `deleteCategory`, `saveSettings`, `syncCategory`. `catalogMaintenance` owns the closed/read-source/read-compact gate and manual reconciliation. No public administration endpoint. Slug uniqueness and category references are transactional. Prices in integer piastres, one integer stock per product, provisional six-image maximum, one primary for active products. A published product at zero stock stays visible without marketplace links.
- Six real initial categories; offers is virtual. Dynamic category records are supported by the backend. Return explicit DTOs only after checking product validity and that the category is active and settled. Sync uses a durable cursor and bounded jobs. Preserve `isDone` and split metadata even when a visible page is empty; serving-generation cursors are opaque. UI page size 20, requested maximum 40, favorites 20 IDs, related at most four.

## Running locally

Use Node 24, npm 11+, installed dependencies, no hosted deployment. The normal `npm run dev:backend` automatically applies tracked backend changes. Reuse the existing linked backend at `http://127.0.0.1:3210`. Keep anonymous mode unset and avoid a second watcher. `test:public-local`, `test:backend` and `test:performance` create their own anonymous targets. The frontend can run standalone. Edge can use `$env:PLAYWRIGHT_CHANNEL = "msedge"`. Keep actual env files and local state private.

See [schema, indexes and errors](DATABASE.md), [architecture and boundaries](ARCHITECTURE.md), [design](DESIGN_SYSTEM.md), [phase evidence](TASKS.md) and the [performance report](PERFORMANCE.md). Key code: `convex/{schema,catalog,validation,publicRead,products,categories,settings}.ts`, `shared/categories.ts`, `src/providers/backend-provider.tsx` and `tests/`.

## Phase 04.6 verification

The owner restored dependencies with `npm ci`, resolved the account mismatch, linked team `rich-time` and project `richtime`, applied the six-table schema and indexes, and confirmed Dashboard access. CLI 1.51.2 was verified locally. The saved local selector, linked project metadata, Vite URL and live instance name agreed. The same backend process served all checks. No reconfiguration, credential change or schema push was needed.

- The CLI system queries `tables` and `tableData` returned six empty tables with terminal pages. Internal `catalogMaintenance:status` reported closed/missing. Ran `begin` with operation `verify` and three bounded `step` calls. The closed/ready checkpoint had zero products, summaries, grants, issues or warnings. Called `activate` once and confirmed compact mode.
- Before and after isolated tests, `catalogReadState` contained one identical compact row. `categories`, `products`, `siteSettings`, `productSummaries` and `publicationGrants` each contained zero rows. No fictional catalog data, benchmark fixtures or leftover public test directories. No rebuild or performance rerun.
- All 11 public queries passed anonymously on the linked instance. Health returned `ok`, lookups returned null, arrays were empty and paginated results were empty and terminal. Related and favorites used a valid absent product ID. Populated visibility and publication integrity were tested separately in isolation. Edge loaded the React health fixture through Vite, opened a WebSocket to port 3210 and rendered `ok`.
- Passed `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:domain` (66/66), `npm run test:backend` (2/2 Edge), `npm run test:public-local` (37/37) and `npm run test:e2e` (24/24 Edge production preview). Sandbox process creation initially blocked Vitest and a direct esbuild probe with EPERM. Both passed outside that restriction. esbuild 0.27.0 transformed TypeScript successfully. The earlier postinstall warning had no observed build impact. npm security settings were unchanged.
- `npm run format:check` initially flagged 22 Windows CRLF test modules. Restored their tracked LF endings with zero Git content changes and extended `.gitattributes` to keep `.mjs` on LF. Repository formatting passed.
- Documentation updated in AGENTS, README, ARCHITECTURE, DATABASE, PERFORMANCE, TASKS and HANDOFF. No staging, commit, push, hosted deployment, billing, Auth or Cloudinary work.

On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Monitor [resource limits](https://docs.convex.dev/production/state/limits) and optimize usage. Starter and Professional are optional and require explicit owner approval, as does billing.

## 04.5B verification

- Measured pair `2c7dfbac-14da-4103-bd23-bd52dc9f0b10`: **724,756 to 224,737 B; 68.99% less**, not 71.63%. Two of eight individual pages met the proposed 70% target. The owner accepted the 2.64 percentage-point gap from the prototype and the additional writes; retain the fail-closed duplicate-permit lookup and control read. Both arms passed 84 matched requests, 16 ordinary traversals, 48 ordered search comparisons, 25 invalid inputs and 20 matched writes. Worker I/O for a 2,000-product category rose about 59.1%. See [actual integrated measurements](PERFORMANCE.md#045b-integrated-measurements).
- 606 resumable bounded steps rebuilt/audited 5,000 unchanged source products, 5,000 summaries, 4,250 permits, no issues. A separate raw-edit verification failed closed as expected; explicit source rollback hid the invalid row and invalidated its old page window. Simulated tests additionally exercised multiple grants, true orphans, byte-budget yield, order at a page boundary, transaction abort and resuming blocked workers. The final comparison and a separate fingerprint-only replay passed. One earlier incomplete arm was discarded from the comparison; no raw reports or local state are staged.
- `convex/{schema,catalog,catalogDomain,summaryProjection,cardReader,readState,catalogMaintenance,publicRead,products,categories,settings}.ts` and clean official `_generated/api.d.ts` implement the new boundary. All original source indexes and API/DTO shapes remain. `src/`, `shared/`, public assets, field/validation modules and `package-lock.json` are unchanged. No new dependency.
- Strict `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:domain` passed. Domain: 66/66 across four files (37 existing, 13 compact security, 16 maintenance). `npm run test:public-local` passed 37 native checks; Edge `test:backend` verifies React connectivity and 13 anonymous denials covering all 12 internal catalog/maintenance paths. Edge production preview `npm run test:e2e` passed 24/24 including light/dark RTL and direct-route refresh. Test fixture changes live under `tests/{domain,fixtures,local-public,performance}`, `tests/backend.smoke.ts`, `playwright.backend.config.ts`, `package.json` and the ESLint writer import rule. The six phase documents are README, DATABASE, ARCHITECTURE, PERFORMANCE, TASKS and HANDOFF.
- Original `127.0.0.1:3210`: matched the project's anonymous instance before any schema edit; read-only `_system/cli/tables` and `tableData` returned exactly `categories`, `products`, `siteSettings`, all empty terminal pages. Detached the project-specific `convex dev` uploader to avoid automatic schema pushes; its native child subsequently exited. No migration, seed, import, restore or schema push ran on that catalog. Read-only `node:sqlite` verification found all three catalog table IDs, **zero document revisions** for each, no derived/control tables and `PRAGMA quick_check = ok`. Code generation used a clean disposable backend without test modules, not the development instance.
- Repository-wide `npm run format:check` passed, as did the separate TypeScript-template Prettier check. The user's `.kilo/kilo.jsonc` contains only the local snapshot preference; Prettier wanted a trailing comma and final newline. Its SHA-256 was identical before and after. Only that exact path was added to `.prettierignore` and `.gitignore`; source, docs, and future shared Kilo commands/agents remain in scope. Nothing was staged before owner acceptance. A negative ESLint probe also confirmed that a new direct mutation registration is rejected without executing or adding it.
- Independent API inventory: loaded the pinned and integrated module registrations in two disposable local module trees without serving them. Both had exactly 11 public functions, all queries. Compared every exported path and parsed `exportArgs()`/`exportReturns()` validator; all matched (contract SHA-256 `d20964f709722f69ce92739a8fb88ef76e17c0a7a990566501ea82923de3898b`).

## 04.5 prototype verification

04.5 added `npm run test:performance:compact`. Pair `1c15e914-4868-4c89-a10b-b80201c3a7e6` passed on two disposable native backends. The eight cold 20/40 paginated reads totaled 724,756 B before and 205,633 B after. Category/20 and offers/20 missed the 70% target individually. Grant reads cost extra document lookups; local latency did not consistently improve. The 2,000-product natural activation still took 126 jobs but used 55.27% more worker I/O. See the [paired tables, projections and security boundaries](PERFORMANCE.md#045-compact-read-model).

- The isolated overlay is in `tests/performance/compact/` (installer, strict TS model templates, paired comparator, internal delete/adversarial fixtures and write probes). Changes outside that directory are `package.json` and `tests/performance/{run,driver,documents,executions,queries,seed-fixture,sync-fixture,synchronization,traffic}.mjs`, plus PERFORMANCE, TASKS and this handoff. No new dependency or import into application code.
- Both arms typechecked their generated Convex models. Each tested 84 correlated requests, 25 invalid inputs, stable 20/40 traversals, interrupted/reversed/category settlement and 20 measured CRUD operations. The compact arm passed 52 public checkpoints with 15 stale-summary cases, whole-transaction rollback and reverse physical summary creation order. Search ordered IDs matched across all 48 case/size tests, including the existing long-token miss and broad-query ceiling.
- `npm run lint` passed. `npm run build -- --outDir <owned temporary directory>` passed both strict typechecks and Vite production build; the temporary output was removed without touching `dist`. `npm run test:performance:compact -- --resume 1c15e914-4868-4c89-a10b-b80201c3a7e6` independently rechecked fingerprints and comparison arithmetic without another deployment. Domain, backend smoke, standalone public-local, frontend E2E and the legacy standalone performance run were not repeated: 04.4 was accepted, application code was unchanged, and the paired run exercised its relevant workloads.
- All 04.5 JS, docs, manifest and five TypeScript templates passed scoped Prettier checks. The repository-wide `npm run format:check` failed only on the unrelated untracked `.kilo/kilo.jsonc`; it was not changed, removed or staged. `git diff --check` passed. Credential-signature scans found no matches in phase files or the six ignored evidence reports.
- The runner removed both run-owned databases. The original local backend remained the same process; identity-checked, read-only queries before and after returned empty terminal pages for `categories`, `products` and `siteSettings`. The three old reports and three new ignored evidence files were retained; no deployment credentials are in the reports or checkpoint. No other database was initialized, updated or restored.

## Previous verification

04.4 added `npm run test:performance` (disposable local backend, internal fixtures, no real images). Three real runs traversed all 4,250 eligible products among 5,000 with 15,000 gallery references. A 2,000-product category reactivated in 126 natural jobs without leaking hidden products. A broad search returned 1,024/1,635 relevant IDs; a wide end-cursor replay returned 120 for a request of 20 and signaled a split. At that checkpoint option C was a proposal, not a schema change.

The original 2026-12-11 regression record reports passes for `lint`, `typecheck`, `format:check`, `build`, `test:domain` (37/37), `test:backend` (2/2), `test:public-local` and `test:e2e` (24/24, Edge production preview). It records no skipped gate and empty development tables before and after the runs. Run lint outside Playwright teardown. A transient Windows cleanup failure led to shared guarded async removal with bounded retries. Storefront source/assets are unchanged; exact reference screenshot hashes were observed in all six comparisons across reruns, with an intermittent same-build desktop dark footer-logo rasterization difference. See [verification details](PERFORMANCE.md#regression-and-isolation).

## Recovery verification

- Parsed all three saved benchmark reports and recalculated the four monthly I/O projections from the reference counters. Only the 17:14 and 17:29 UTC runs have complete worker I/O evidence; see [recorded run](PERFORMANCE.md#recorded-run). No benchmark, regression suite or build was rerun during recovery.
- The Vitest cache marks both domain test files as not failed. Playwright's shared `test-results/.last-run.json` says `passed` with no failed tests; it does not give separate suite totals. Discovery without executing test bodies registered 37 domain cases (including parameterized cases), 2 backend checks and 24 frontend tests. The pass counts above are from the original runs, not from discovery.
- At 17:51 UTC, the live instance identity at `http://127.0.0.1:3210` matched the project's anonymous deployment. Read-only Convex table queries confirmed that `categories`, `products` and `siteSettings` each existed and returned an empty terminal page. The only `convex-local-backend` process had been running since 15:32 UTC. The normal `.convex/local/default/` state and three ignored JSON reports remain; neither `perf-test-*` nor `public-query-test-*` directories remained under `.convex/`. Nothing needed deletion or restart.
- At 04.4 recovery, `HEAD` was still the 04.3 checkpoint: 7 modified tracked files, 13 untracked phase files, nothing staged. After the owner accepted 04.4, the scoped 20-file local checkpoint above was created. No raw reports or temporary state were committed.

## Phase 05.1 authentication foundation

Implementation is in progress on local branch `auth` at checkpoint `26f3df0614ef47889ccfb3ac7974ff4337d8cf29`. The 04.6 checkpoint named `chore: finalize Convex account linking and catalog initialization` was created as an approved local-only commit before Auth work. Its working-tree and staged state remain clean for the authentication phase; no GitHub push was made.

Convex Auth v2.1.0 is selected. It supports the installed Convex 1.51.2 and React 19 peer range, while the repository must not mix it with Convex Auth v1 APIs. The official Google component and method are mounted with `/oauth/google/callback`. A `users` table stores the validated Google `sub`, verified-email claim and optional profile text. `convex/authz.ts` exposes `requireAdmin` and rejects missing configuration, anonymous callers and mismatched identities. `convex/users.ts` denies unauthorized Google profiles before inserting an application user.

The exact current linked local callback comes from `npx convex env get CONVEX_SITE_URL`: `http://127.0.0.1:3211`. The callback URI is therefore `http://127.0.0.1:3211/oauth/google/callback`. This URL is deployment-specific and was not exercised with real Google credentials. Google callback and redirect restrictions remain unverified. If Google rejects loopback or the linked local backend cannot serve an approved HTTPS redirect, use an owner-approved public HTTPS/cloud development deployment or tunnel; do not change this local path or deploy to production without approval.

## Phase 05.1 review fixes

Verified 2026-12-12: added `convex/auth.config.ts` using the official Convex Auth v2 `convexAuthProvider()` provider. This is required for Convex to accept Auth component access tokens; it does not weaken authorization or register a public admin path. The disposable runner now captures Playwright stdout/stderr instead of hiding a child failure.

The backend failure root cause was missing Playwright Chromium, not Google OAuth. The captured error was `browserType.launch: Executable doesn't exist at ...\chromium_headless_shell-1255\...`; installing Chromium with `npx playwright install chromium` resolved it. The isolated deployment installed both Auth components and still passed anonymous public/identity setup plus all 13 internal write/maintenance denials. No real Google credentials, ID/access tokens or administrator identity were used.

Officially verified for installed `@convex-dev/auth` v2.1.0: Google setup mounts `authGoogle` with `httpPrefix: "/oauth/google"`, and the callback is `<CONVEX_SITE_URL>/oauth/google/callback`. The exact current linked local callback is `http://127.0.0.1:3211/oauth/google/callback`; this was read from `npx convex env get CONVEX_SITE_URL` and remains deployment-specific. Convex env names are `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET`, `RICHTIME_ADMIN_GOOGLE_SUB`, and optional `SITE_URL=http://localhost:5173`. `CONVEX_SITE_URL` is generated by Convex and must not be set manually. Missing `RICHTIME_ADMIN_GOOGLE_SUB` fails closed.

Actual validation: lint passed; strict typecheck passed; formatting passed; build passed; domain 72/72; public-local 37/37; backend smoke 2/2 with 37 public checks; E2E 24/24. A stale Vite process initially held port 5173 and was stopped by its exact PID before E2E passed. No Cloudinary integration, login page, hosted deployment, billing change or Phase 05.2 work was added. No Phase 05.1 completion commit was created.

## Phase 05.2 implementation checkpoint

Phase 05.1 is checkpointed locally at `330d9df` (`feat: establish secure single-admin authentication foundation`). Phase 05.2 adds Convex Auth React integration and `/admin/login` plus `/admin`. The login page uses the official Google OAuth method, theme-aware logos, RTL Cairo layout and accessible loading/errors. The protected route waits for auth/query loading, redirects anonymous visitors, denies unauthorized identities and missing configuration, and exposes only a placeholder to the authorized administrator. Logout uses the official Convex Auth action.

The server-side `requireAdmin` guard remains authoritative. `users.getAdminStatus` returns only fixed status values and does not expose subject or email. No public identity-debug endpoint or public admin write exists. The public catalog remains independent of authentication.

## Phase 05.2 validation

Verified locally on 2026-12-12:

- The linked callback host is `http://127.0.0.1:3211`; the OAuth callback URI is `http://127.0.0.1:3211/oauth/google/callback`. `RICHTIME_ADMIN_GOOGLE_SUB` is currently missing, so the application returns fail-closed status and does not provision an administrator.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` and `npm run test:domain` passed. Domain authentication coverage passed 73/73.
- `npm run test:public-local` passed 37/37 public catalog checks. `npm run test:backend` passed 37 public checks and 2/2 browser smoke checks.
- `npm run test:e2e` passed 26/26 Playwright checks after the admin redirect fix, covering Arabic RTL, both themes, responsive widths, anonymous `/admin` redirect, public catalog access, loading-safe route structure and keyboard focus.
- A rebuilt production preview reran `npm run test:e2e` with `RICHTIME_PREVIEW=1`; 26/26 checks passed.
- Authentication callbacks, unauthorized real accounts and logout were not exercised with a real Google account. These remain owner-interaction gates.

## Phase 05.3 authorization and session audit

Owner-confirmed Phase 05.2 behavior is preserved. The owner configured the real
linked-development Google administrator subject and verified login, protected
access, logout and re-login, refresh persistence, anonymous `/admin` redirect,
unauthorized-account rejection and anonymous public catalog access.

Security review found that the public `users.getCurrentUser` query exposed
application user fields even though the UI did not use it. It was removed.
The remaining public user surface is `users.getAdminStatus`, which returns only
fixed status labels and is needed for route loading.

Convex public writes remain catalog-domain-internal; public exports are limited
to catalog reads, health and the fixed admin-status query. Internal callback
functions remain internal. `requireAdmin` still requires configuration, a live
authenticated session, `emailVerified`, and exact `googleId === subject`.
There is no public promotion path.

The installed Convex Auth v2.1.0 implementation uses 60-second access tokens,
a 30-day session maximum, 30-day inactivity timeout, rotating refresh tokens,
namespaced `localStorage` JWT/refresh-token storage and server session
invalidation. Logout calls the official sign-out mutation. The session watcher
reactively clears a locally revoked session. Direct `/admin` navigation waits
for auth/status loading and redirects safely. OAuth state and redirect origins
are handled by the installed Google/OAuth implementation.

Changing the configured administrator subject rejects the previous subject in
every `requireAdmin` and status check, but does not itself delete the old
Convex session row. It is therefore safe as application authorization
revocation while remaining a session-lifetime limitation. The recovery and
handover procedure is in [SECURITY.md](SECURITY.md).

Verification on 2026-12-12:

- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run format:check`: passed.
- `npm run build`: passed.
- `npm run test:domain`: 72/72 passed.
- `npm run test:backend`: public 37/37 and browser smoke 2/2 passed.
- `npm run test:public-local`: 37/37 passed.
- `npm run test:e2e`: 26/26 passed against development and 26/26 against production preview.
- `scripts/verify-google-oidc.mjs`: Promise-based `readFile` is present and Node syntax check passed.

Automated identities are synthetic or anonymous. The owner-confirmed real OAuth
and session results are recorded as owner-operated evidence, not as automated
test success. No Phase 05.3 completion commit is created before owner approval.

## Phase 05 final acceptance additions

The 73-to-72 domain-test reduction is a removal of the obsolete anonymous
`users.getCurrentUser` regression. That endpoint was removed because it exposed
application user fields. It did not contain required security coverage: its
single assertion was replaced by fixed-status fail-closed coverage and
server-side `requireAdmin` replacement coverage. The required Google profile,
verified-email, missing-configuration, unauthorized-subject and callback denial
assertions remain covered.

Runtime verification for `scripts/verify-google-oidc.mjs` uses synthetic JWT
claims, Promise-based local file-reading mocks, mocked JWKS/fetch and mocked
RS256 verification. It tests successful subject extraction plus issuer,
audience, expiration, email-verification and signature rejection.

Protected backend replacement is covered by calling the real `requireAdmin`
guard with a synthetic old subject and replacement subject. The old Google
identity is rejected from backend authorization after subject replacement.
Changing the subject does not delete existing Convex Auth sessions or their
rows; it only makes every protected `requireAdmin` check fail for the previous
subject. Explicit logout or server-side session revocation is required to
invalidate the old refresh/session lifecycle itself.

Production XSS prerequisites are escape-by-default React rendering, no raw HTML
injection or unsafe URL schemes, strict URL validation, and an HTTP-header CSP
without script `unsafe-eval` or `unsafe-inline` unless a separately reviewed
nonce/hash implementation is provided.

Final validation on 2026-12-12:

- lint, strict typecheck, formatting and build passed.
- domain suite passed 78/78, including the synthetic Promise-based OIDC runtime
  regressions and the protected `requireAdmin` administrator-replacement
  rejection.
- backend smoke passed 37 public checks and 2/2 browser checks.
- disposable public-local suite passed 37/37.
- development Playwright passed 26/26.
- production-preview Playwright passed 26/26.

## Approval gates

**Next gate** is owner acceptance of 04.6 and explicit authorization for the completion commit and Phase 05. Dashboard edits/imports/restores bypass the writer; use [migration and recovery](DATABASE.md#migration-and-recovery), including external isolation for a full restore and restarting pagination windows. Search remains ranked, not strict AND; long Arabic tokens and broad-query limits remain. Confirm actual traffic, provider terms, quotas and image costs, keep billing disabled and require verified database/image restoration before launch.

## Phase 06.1 planning checkpoint

Phase 06.1 was executed as a planning and setup-design phase only. No external Cloudinary account was created, no asset was uploaded, no database schema changed, no upload endpoint was added and no billing or deployment action was taken.

- Official Cloudinary Free-plan and billing sources confirm 25 pooled monthly credits, no credit card requirement and a rolling 30-day window for transformation/bandwidth usage. Storage is a live snapshot. Commercial use is permitted under the official Terms for an owned/operated business website, subject to acceptable use and current account limits.
- The catalog audit preserves the existing authoritative `products` table, compact `productSummaries`/`publicationGrants` model and public visibility behavior. The existing six-image limit and primary-image rule remain unchanged.
- The proposed capacity model includes original, derived and revision/backup storage and rolling bandwidth scenarios in [MEDIA.md](MEDIA.md).
- The proposed signed browser upload is Convex-admin guarded, server parameter allowlisted, one-time, bounded and provider-response verified.
- The owner must provide no credentials to an agent. Exact Cloudinary environment setup and required placeholders are recorded in [MEDIA.md](MEDIA.md) and `.env.example`.
- Actual account-specific limits, separate development/production isolation and replacement credentials remain owner actions.
- Conditional review corrected: the capacity model now separates stored assets, uploads, generated derivatives and traffic; one Free account is mandatory and extra accounts are prohibited for quota bypass under the AUP; provider signatures are documented as valid for one hour and are distinct from shorter consume-once application tickets.
- Development fixtures use namespaces/public-ID prefixes inside the one account. This provides organization, not quota or security isolation.
- Fixed application policies remain code constants. Deployment-specific variables are limited to cloud name, API key, API secret and upload folder.
- Final validation on 2026-12-12: full Prettier format check, lint and strict typecheck passed; build passed; 78/78 domain tests, 37/37 public-local checks, 37 public checks plus 2/2 backend browser checks, and 26/26 E2E checks passed.
- The E2E redirect was retested with the linked local Convex process at `http://127.0.0.1:3210` and passed. No standalone anonymous retry is considered a code failure; it requires a live or explicit unavailable-backend state.
