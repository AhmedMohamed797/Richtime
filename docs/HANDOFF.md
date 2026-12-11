# Richtime handoff

## Current checkpoint

Branch `backend-foundation`; latest approved local commit `69d64fb5345aa9ef53a672bdc1454fb87357efdf` (04.3, public catalog queries and Arabic search). Phase 04.4 is in the working tree for review. Do not commit it or start Phase 05 before owner approval.

## What exists

Arabic RTL catalog for one future administrator: approximately 5,000 manually entered products and 15,000 image references. There is no checkout, order management, customer account or import feature. The frontend is a React/Vite/strict TypeScript shell with React Router, Tailwind, shadcn/ui, Lucide, Cairo, both brand logos and theme support. It does not consume catalog queries yet. The backend is Convex 1.51.2. npm, Vitest/convex-test and Playwright are in use. Convex Auth, Cloudinary, React Hook Form/Zod, Motion and Cloudflare Pages are later-phase tools; GitHub is the source host.

- Public queries: `categories.listPublic`, `categories.getBySlug`, `products.listLatest`, `products.listByCategory`, `products.listOffers`, `products.getBySlug`, `products.listRelated`, `products.getByIds`, `products.searchByName`, `settings.getPublic` and constant `health.ping`.
- Internal mutations only: `catalog.saveProduct`, `saveCategory`, `deleteCategory`, `saveSettings`, `syncCategory`. No public administration endpoint. Keep slug uniqueness and category references transactional. Prices in integer piastres, one integer stock per product, provisional six-image maximum, one primary for active products. A published product at zero stock stays visible without marketplace links.
- Six real initial categories; offers is virtual. Dynamic category records are supported by the backend. Return explicit DTOs only after checking product validity and that the category is active and settled. Sync uses a durable cursor and bounded jobs. Preserve raw pagination metadata even when a visible page is empty. UI page size 20, requested maximum 40, favorites 20 IDs, related at most four.

## Running locally

Use Node 24, npm 11+, installed dependencies, no hosted deployment. In PowerShell set `$env:CONVEX_AGENT_MODE = "anonymous"`, then `npm run dev:backend`; in another terminal run `npm run dev:frontend`. The example backend URL is `http://127.0.0.1:3210`; restart Vite after the CLI sets its local public URL. Edge can use `$env:PLAYWRIGHT_CHANNEL = "msedge"`. Keep actual env files and local state private.

See [schema, indexes and errors](DATABASE.md), [architecture and boundaries](ARCHITECTURE.md), [design](DESIGN_SYSTEM.md), [phase evidence](TASKS.md) and the [performance report](PERFORMANCE.md). Key code: `convex/{schema,catalog,validation,publicRead,products,categories,settings}.ts`, `shared/categories.ts`, `src/providers/backend-provider.tsx` and `tests/`.

## Latest verification

04.4 added `npm run test:performance` (disposable local backend, internal fixtures, no real images). Three real runs traversed all 4,250 eligible products among 5,000 with 15,000 gallery references. A 2,000-product category reactivated in 126 natural jobs without leaking hidden products. A broad search returned 1,024/1,635 relevant IDs; a wide end-cursor replay returned 120 for a request of 20 and signaled a split. The no-cache illustrative workload approaches the Free I/O cap at 5,000 visits/month. Option C (compact summary prototype) is a separate proposal, not an implemented or authorized schema change.

The original 2026-12-11 regression record reports passes for `lint`, `typecheck`, `format:check`, `build`, `test:domain` (37/37), `test:backend` (2/2), `test:public-local` and `test:e2e` (24/24, Edge production preview). It records no skipped gate and empty development tables before and after the runs. Run lint outside Playwright teardown. A transient Windows cleanup failure led to shared guarded async removal with bounded retries. Storefront source/assets are unchanged; exact reference screenshot hashes were observed in all six comparisons across reruns, with an intermittent same-build desktop dark footer-logo rasterization difference. See [verification details](PERFORMANCE.md#regression-and-isolation).

## Recovery verification

- Parsed all three saved benchmark reports and recalculated the four monthly I/O projections from the reference counters. Only the 17:14 and 17:29 UTC runs have complete worker I/O evidence; see [recorded run](PERFORMANCE.md#recorded-run). No benchmark, regression suite or build was rerun during recovery.
- The Vitest cache marks both domain test files as not failed. Playwright's shared `test-results/.last-run.json` says `passed` with no failed tests; it does not give separate suite totals. Discovery without executing test bodies registered 37 domain cases (including parameterized cases), 2 backend checks and 24 frontend tests. The pass counts above are from the original runs, not from discovery.
- At 17:51 UTC, the live instance identity at `http://127.0.0.1:3210` matched the project's anonymous deployment. Read-only Convex table queries confirmed that `categories`, `products` and `siteSettings` each existed and returned an empty terminal page. The only `convex-local-backend` process had been running since 15:32 UTC. The normal `.convex/local/default/` state and three ignored JSON reports remain; neither `perf-test-*` nor `public-query-test-*` directories remained under `.convex/`. Nothing needed deletion or restart.
- Recovery changed documentation only. `HEAD` is still the 04.3 checkpoint on `backend-foundation`: 7 modified tracked files, 13 untracked phase files, nothing staged. No schema change, deployment or 04.4 completion commit. The local phase is complete; owner review is the next gate.

## Approval gates

Arabic search is ranked, not strict all-terms matching. Long Arabic tokens can be missed; search read budgets are not enforced like ordinary index budgets in 1.51.2. Production free-plan commercial eligibility remains unconfirmed. Keep billing off. The client supplies the domain and contact/content inputs. Require a verified database and image backup/restore before launch. Next proposed phase is **05: agree the auth provider, provisioning, single-admin allowlist and recovery, prevent public registration, and test direct calls as anonymous, non-admin and admin**. No Auth, uploader, dashboard or production work is authorized now.
