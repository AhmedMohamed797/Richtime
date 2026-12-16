# Implementation roadmap

Status legend: [ ] pending; [x] verified. Owner approval is required before moving to next phase. Update this file with evidence, changed files and unresolved issues after each phase.

## 01 — Planning

- [x] Draft AGENTS, README, PRD, architecture, database and design system, roadmap.
- [x] Owner reviewed the scope and approved the Phase 01 baseline and Phase 02.

## 02 — Environment setup

- [x] Inspected the workspace and Node, npm, and Git. Verified current Vite, Cloudflare Pages, and lint tooling compatibility.
- [x] Created the Arabic RTL Vite starter in the workspace root and preserved the planning documents. Configured strict TypeScript, ESLint, Prettier, EditorConfig, Node requirements, Git ignore, and the npm lockfile.
- [x] Installed the Phase 02 dependencies with strict peer and engine checks. Initialized the local Git repository on `main`.
- [x] Verified lint, typecheck, formatting, production build, and both local servers. Headless Edge rendered the placeholder with Arabic RTL in development and production preview.
- [x] Owner accepted Phase 02 and approved the Phase 03 checkpoint and frontend foundation.

## 03 — Frontend foundation

- [x] Expanded navigation to seven sections and verified both bag routes via links, direct URLs and refresh. All 24 Edge tests passed on production preview, including both themes at eight widths from 320 to 1440px. The final mobile card spans the row and matches the other card heights. All 16 navigation screenshots are in `playwright-report/category-expansion/`.

- [x] Applied the charcoal dark palette across the public shell and shadcn primitives. Verified lint, typecheck, formatting, build and 24 Edge tests on production preview, including nested routes in both themes, responsive RTL, theme persistence and keyboard focus. Six local screenshots at 390, 768 and 1440px are in `playwright-report/charcoal/`. Dark foreground on the page has 13.63:1 contrast, muted text on cards has 6.46:1, and the focus color against the hover surface has 5.66:1.

- [x] Integrated the approved local logo in the header and footer. Verified identical source and build asset hashes and 23 passing Edge tests on production preview, including both themes at eight viewport widths.

- [x] Re-ran the Phase 02 checks and reviewed the clean tracked baseline. Created local checkpoint `6229baef9da424e7b8a777ee11391bb8f5f16b43` on `frontend-foundation`, preserving the existing initial commit.
- [x] Configured Tailwind with the Vite plugin, shadcn Radix RTL, Cairo with its license, and the shared TypeScript/Vite alias.
- [x] Built the public shell, category navigation links, route placeholders, accessible content states, and persistent light, dark, and system themes.
- [x] Ran the Playwright suite against the dev server and production preview. Verified nested route refresh, keyboard navigation, theme startup and persistence, Cairo delivery, EGP formatting, and responsive RTL.
- [x] Phase 03.1 corrected category card spacing and row layout during owner review. Verified the responsive category grid in both themes and both local environments.
- [x] Frontend checkpoint merged before the owner authorized Phase 04.1.

## 04 — Convex database/backend

On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Billing, upgrades and production deployment require explicit approval.

- [x] 04.1 — Convex Setup & Database Schema accepted and checkpointed at `f1976e55d94405310fb50dff8b773143f277bd74`. Existing frontend checkpoint `60db64bb4722e929476401ca77de5d0ef17aee31` passed 24 Edge tests before integration. Normalized Windows checkout line endings to pass the original formatting gate. Convex 1.51.2 started anonymously on loopback, accepted the schema and generated the API and data model. The CLI listed categories, products and siteSettings. Lint, frontend/backend typecheck, formatting and production build passed. Edge passed all 24 frontend regressions after integration and a separate React-to-local-Convex query test. No application records were seeded.
- [x] 04.2 — Business Logic, Validation & Indexes accepted and checkpointed at `3215811fea99b35f325ddcedcdccd8ec1a2f4101`. Verified lint, strict typecheck, formatting and build. All 32 isolated Vitest/convex-test cases passed. Edge passed 24 frontend regressions and two real local backend checks (React query and anonymous rejection of five internal mutations). The local CLI applied the indexes, regenerated types and confirmed all three application tables empty. See DATABASE.md for field limits, index order, fail-closed visibility and recovery.
- [x] 04.3 — Public Queries, Arabic Search & Pagination reviewed, accepted and checkpointed at `69d64fb5345aa9ef53a672bdc1454fb87357efdf`. Reran lint, typecheck, formatting, build, 37 simulated domain/public tests, two real local backend checks, the disposable local public API suite and 24 Edge frontend regressions before committing. Development tables were confirmed empty. See DATABASE.md for search and pagination semantics.
- [x] 04.4 — Testing, Integration & Performance accepted and checkpointed locally at `3b97c1cbfae8fedcf2bada555e1e426d42b36464` (`test: validate catalog performance and free-tier feasibility`). Three saved reports rechecked; two have full worker I/O evidence. The staged 20-file checkpoint passed whitespace and credential-signature checks and excluded env, database state, raw reports and build/test outputs. See [04.4 regression evidence](PERFORMANCE.md#regression-and-isolation).
- [x] 04.5 — Database I/O optimization prototype **accepted and checkpointed locally at `71674a0cbda9a7125c82adb7cfd4f5dd45319c2a`**. The owner authorized Option C for 04.5B. Revalidated the original paired fingerprints and native-byte arithmetic before the 23-file prototype-only commit. The 5,000-product fixture saved 71.63% across eight inputs; two 20-item cases were below 70%. All 16 ordinary traversals and 48 ordered search comparisons matched. Worker I/O rose 55.27%. See [prototype evidence](PERFORMANCE.md#045-compact-read-model).
- [x] 04.5B: integrated the compact reader, transactional domain writes, permits and internal reconciliation/rollback in the main application source. Verified the 11 public contracts against the checkpoint. Disposable native migration: 606 steps, 5,000 unchanged products, 5,000 summaries, 4,250 grants, zero issues. A subsequent privileged inconsistency failed audit and could not activate; explicit guarded source rollback succeeded. All 16 ordinary and 48 search traversals matched. Lint, strict types, repository formatting, build, domain/security/maintenance (66/66), native public queries (37/37), backend smoke (2/2) and Edge preview (24/24) passed. Original development tables remained empty and unmigrated. See [measured results](PERFORMANCE.md#045b-integrated-measurements), [recovery procedure](DATABASE.md#migration-and-recovery) and [changed files and limitations](HANDOFF.md#045b-verification).
- [x] 04.5B accepted by the owner, including the **68.99%** reduction (724,756 to 224,737 B) and higher write I/O (about 59.1% more total worker I/O to synchronize the largest category). Both safety checks stay enabled. Local checkpoint: `feat: integrate compact catalog read model and publication integrity`, following `71674a0` on `backend-foundation`.
- [x] 04.6 — Owner confirmed account linking, schema/index application and Dashboard access for `rich-time/richtime`. Verified the running local instance and six initially empty tables. Three bounded verification steps reached ready with zero issues or warnings. Activated compact reads. One unchanged control row and five empty tables after isolated tests.
- [x] Verified all 11 linked public queries and React connectivity in Edge. Lint, typecheck, formatting (after adding `.mjs` to the LF rules in `.gitattributes`), build, direct esbuild transform, domain (66/66), backend (2/2), public-local (37/37) and Edge preview (24/24) passed. See [04.6 evidence and changed files](HANDOFF.md#phase-046-verification).
- [ ] Owner accepts Phase 04.6 and authorizes the completion commit and Phase 05.

## 05 — Auth/security

**Phase 05 status: complete and ready for owner-approved handover to Phase 06.**

- [ ] 05.1 — Authentication foundation implementation: Convex Auth v2.1.0, Google OIDC preferred method, stable-`sub` allowlist, fail-closed missing configuration, reusable `requireAdmin`, unauthorized pre-insert denial and public catalog preservation. Owner still must provide the Google OAuth application and actual administrator `sub`. Gate: owner acceptance and security tests.
- [ ] 05.1 review fixes: agent-agnostic instructions, `convex/auth.config.ts`, backend runner failure capture and Google/OIDC configuration verification. Verified lint, typecheck, formatting, build, domain 72/72, public-local 37/37, backend 2/2 plus 37 public checks, and E2E 24/24 on 2026-12-12. Backend failure root cause: missing Playwright Chromium executable. Public/anonymous connectivity and anonymous write denials passed. Missing credentials remain an owner gate; no login page or 05.2 work started.
- [x] 05.2 — Admin identity bootstrap procedure, `/admin/login`, protected `/admin` placeholder and logout UI. Approved local checkpoint: `270373b7633d010cf87537d7fd3e683328f23b33`.
- [x] 05.3 — Authorization and session security audit. Security boundary review, session behavior review, runtime OIDC verification tests and protected backend replacement regression are verified. Phase 05 final completion checkpoint is pending final validation and owner approval for the checkpoint.
- [x] Final acceptance validation passed on 2026-12-12: lint, typecheck, formatting, build, domain 78/78, backend 37 public checks plus 2/2 browser smoke, public-local 37/37, and E2E 26/26 in development and production preview.

## Phase 05 final acceptance

- [x] Google administrator login and logout behavior confirmed by the owner.
- [x] Public catalog remains anonymous and protected backend authorization is fail-closed.
- [x] Synthetic runtime OIDC, invalid-token and protected replacement regressions are in the domain suite.
- [ ] Final Phase 05 completion commit; create after the full validation suite passes.
- [ ] Phase 06 remains owner-approved before implementation.

## 06 — Cloudinary

- [x] 06.1 — Official Free-plan and commercial eligibility verification, existing catalog audit, capacity model, compression policy, signed-upload/lifecycle design, owner setup and environment documentation. Planning only; no account, upload, endpoint, schema or billing change. Conditional review completed and corrected on 2026-12-12: capacity now separates storage, uploads, derivatives and traffic; one-account AUP restrictions, one-hour provider signatures, namespace isolation limitations and deployment-variable minimization are documented.
- [x] 06.1 final validation — full format check, lint, strict typecheck and build passed; domain 78/78, public-local 37/37, backend smoke 37 public checks plus 2/2 browser checks, and E2E 26/26 passed with local Convex running.
- [ ] 06.2 — Implement secure upload and asset lifecycle primitives. The implementation added schema, signed allowlisted authorization, consume-once verification, reference reservations, bounded deletion/reconciliation and browser image utilities. Final validation and owner approval are pending; no real Cloudinary asset operation is performed.
- [ ] 06.2 owner approval — Verified implementation and mocked tests are complete. Owner must review the bounded real-integration smoke procedure, authorize one disposable real upload/finalize/release/delete cycle, and confirm final schema/deployment behavior before a completion commit.
- [ ] 06.2 live smoke — Implementation and mocked regressions are complete. The owner must confirm Free/billing status and use an authenticated browser/application session because `/admin` has no upload UI. One authorized disposable image cycle remains pending; no completion commit is created.
- [x] 06.2 live smoke — Owner-confirmed synthetic upload reconciliation and deletion completed. Cloudinary exact lookup returned 404 and Convex deletion lifecycle reached completed/deleted.
- [x] 06.2 live-smoke UI — Development-only protected panel was implemented and removed after owner-confirmed live verification. Automated checks passed.
- [x] 06.2 live-smoke 404 fix — Confirmed folder/public-ID duplication and legacy doubled public-ID reconciliation. Final scheduled deletion execution succeeded.
- [x] 06.2 final acceptance — Temporary smoke code is absent from production; provider lookup and exact/legacy reconciliation plus internal scheduled lifecycle authentication have domain regression coverage. Final validation passed on 2026-12-12: lint, strict typecheck, formatting, build, domain 92/92, backend smoke 37 public checks plus 2/2 browser checks, public-local 37/37, and E2E 26/26 in both development and production preview.

- [ ] 06.3 — Owner review required. Image optimization, reusable
      `ProductImage`, bounded delivery policy and backup documentation are
      implemented. Synthetic Edge measurements and domain/E2E coverage pass.
      Completion commit, real Cloudinary operations and Phase 07 integration remain
      unauthorized until owner approval.

- [x] 06.3 final acceptance — Replaced the detailed-texture WebP-only candidate
      with smallest-candidate selection, correct separate upload/derived/bandwidth
      capacity accounting, and retained production backup/restoration and account
      usage prerequisites. Final validation passed and the approved local
      completion checkpoint may be created.

## Phase 06 final status

- [x] Phase 06 complete locally. No real Cloudinary upload/deletion, account
      setting, billing, deployment or GitHub push occurred. Production backup,
      restoration verification and actual account usage review remain prerequisites.

## 07 — Admin dashboard

- [x] 07.1 — Admin layout and navigation resumed and formatted on
      `feature/admin-dashboard` after the stable
      `60f7e847c165e479fef86f05bd9c4f9920304556` checkpoint. The reusable
      protected admin shell, RTL sidebar/drawer, theme-aware logo, theme
      switcher, logout, storefront link, required nested routes, active
      navigation and honest dashboard pending states are implemented. Added
      development E2E route/layout coverage. Verified lint, typecheck,
      formatting and build; domain 96/96, backend 37 public checks plus 2/2
      browser checks, public-local 37/37, development E2E 28/28 and
      production-preview E2E 26 passed with 2 intentional skips. Working
      changes remain uncommitted and await owner approval. No 07.2 CRUD or
      settings implementation was started.
- [x] 07.1 approved local checkpoint created for
      `feat: implement responsive admin dashboard layout and navigation`.
      Administration route modules were lazy-loaded; public storefront routes
      no longer eagerly import the complete admin shell. The build retains a
      494.52 kB initial chunk; route/bundle optimization remains appropriate
      for Phase 10 review.
- [x] 07.2 Category management implementation and verification after the
      `1a395bb96b8255d7f9c929e7a065b1a3335feefb` checkpoint. Protected Convex
      list/edit/delete/reorder/initialization operations and the Arabic RTL
      page are implemented; focused authorization, integrity and responsive
      tests and complete validation passed. Domain 100/100, lint/typecheck/
      formatting/build passed, backend 37/37 plus 2/2 browser, public-local
      37/37, development E2E 28/28 and production-preview 26 passed with 2
      intentional skips. These results predate recovery. The local recovery
      checkpoint passed typecheck, lint and domain tests (100/100).
      See Fix 02 below for public category visibility.
      No linked database initialization was performed.
- [x] 07.2 Fix 01 after `c572462` corrected admin category navigation and
      stale saved drafts. `npm run typecheck` and `npm run lint` passed.
      `npm run test:e2e -- tests/admin-category-refresh.spec.ts` passed
      1/1 using an isolated client. Owner confirmed 6/6 manual checks passed.
- [x] 07.2 Fix 02 after `008b3e7` passed 8/8 owner checks. Public cards and
      direct routes now share the visible list. `npm run typecheck` and
      `npm run lint` passed. Targeted `npm run test:e2e` passed 1/1
      (public category visibility, temporary Playwright config for localhost).
      Targeted `npm run test:domain` passed 4/4 in public and catalog tests
      covering public fields, blocked reactivation, reversal and deactivation.
- [x] 07.2 final acceptance (2026-12-13). `npm run lint`, `npm run typecheck`,
      `npm run format:check` and `npm run build` passed. `npm run test:domain`
      passed 100/100, `npm run test:backend` passed 37/37 plus 2/2 browser,
      and `npm run test:public-local` passed 37/37. `npm run test:e2e` passed
      30/30 in development (existing localhost server) and 26 in production
      preview with four intentional skips for the two regression fixtures,
      synthetic compression and the admin layout preview.
- [x] 07.3A Product CRUD foundation (2026-12-13, base `7e87d73`).
      Protected draft creation, replacement, individual retrieval and safe
      deletion reuse catalog validators and transactional writers. Six new
      isolated tests cover authorization, fields, references, slugs, media
      locks, public visibility and summary/grant integrity. `npm run typecheck`
      and `npm run lint` passed. `npm run test:domain` passed 106/106 across
      nine files after a sandbox spawn denial and a session fixture fix.
- [x] 07.3B Product gallery integration (2026-12-13, approved 07.3A
      checkpoint `201af77`). Protected transactional attachment, order,
      primary selection, replacement, removal, draft deletion and queued
      cleanup. Five new synthetic tests cover owner checks, invalid assets,
      six-image limit, concurrency, publication and deletion retries.
      `npm run typecheck`, `npm run lint` and `npm run test:domain` passed
      (111/111 in nine files). No provider calls or linked data changes.
- [x] 07.3C Protected publication and published CRUD (2026-12-13,
      approved 07.3B checkpoint `2ca4378`). Verified revision checks,
      authorization, active category and gallery eligibility, price and URL
      validation, zero-stock visibility, withdrawal and atomic deletion.
      `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm run build`, `npm run test:domain` (115/115), `npm run test:backend`
      (37/37 plus 2/2 browser) and `npm run test:public-local` (37/37) passed.
      After a Vite lock and unavailable linked backend, Edge Playwright ran
      against disposable Convex with six category fixtures. Development passed
      30/30 after clearing the preview flag. Preview passed 26 with four
      development-only skips. Temporary runner and config removed.
      `npm run test:performance` initially lacked Auth configuration. Added
      synthetic values only for the disposable integrated arm. Both arms
      passed on rerun with 5,000 products and 15,000 image references
      (pair `c9411ab5-3b72-4941-b263-a05be71e63d5`).
- [x] 07.4A Arabic RTL product create/edit forms (2026-12-13, approved
      07.3C checkpoint `6c5bdec`). React Hook Form and Zod, shared catalog
      validation, exact EGP conversion, draft creation, revision-aware edits,
      duplicate submission and unsaved changes protection. Resumed verified
      linked local synchronization without inserting products.
      `npm run typecheck` and `npm run lint` passed.
      `npm run test:domain -- tests/domain/product-form.test.ts` passed 2/2.
      Targeted `npm run test:e2e` passed 7/7 in Edge including five isolated
      form tests (360 px dark and 1440 px light, navigation, logout, missing
      product) plus existing login and layout tests. Temporary Playwright
      configuration used a separate Vite port and was removed.
- [x] 07.4B Product editor gallery (2026-12-13, base `2bdda2f`). Verified
      compression, progress, six-image limit, primary selection, reorder,
      partial failures, retry, cancellation, replacement, removal, draft
      preservation, protected previews and delayed orphan checks.
      `npm run typecheck` and `npm run lint` passed. Targeted
      `npm run test:domain` passed 36/36 (product-management, media,
      product-form). Targeted `npm run test:e2e` passed 10/10 in Edge
      (admin-product-gallery, admin-product-form, image-compression),
      including 360 px dark and 1440 px light. Temporary Playwright config
      removed. Provider responses were simulated and scheduled jobs frozen.
- [x] 07.4C Publication controls, live-edit confirmation, deletion, eligibility
      and active editor protection (2026-12-13, base `4a1e420`). Automated
      verification passed `npm run typecheck`, `npm run lint`, `npm run build`
      (558.19 kB main chunk warning), `npm run test:domain` 119/119,
      `npm run test:backend` 37/37 plus 2/2 browser, `npm run test:public-local`
      37/37 and `npm run test:e2e` 41/41 development on a temporary Vite port,
      26 passed and 15 development-only skips in production preview.
      `npm run test:performance` completed both workloads but failed Windows
      cleanup with EBUSY. Preserved the raw integrated result, checked every
      non-generated application input and both fingerprints, stopped the
      run's orphan executor, removed its fixture and reconstructed the report
      envelope. `npm run test:performance -- --resume 94e2ce55-0deb-4fce-adc3-a2c97ca08d21`
      passed the paired comparison. No workload or assertion was changed.
      `npm run format:check` and `git diff --check` passed.
- [x] Owner accepted [07.4C live verification](PRODUCT_SMOKE.md): 13/13
      checks passed. Both synthetic assets were deleted automatically; exact
      Cloudinary lookups returned 404 and no dangling references remain.
- [x] Cloudinary signing mismatch fixed and covered by a red/green media
      regression (19/19). Full public ID preservation is unchanged. No live
      upload or database mutation was performed during the fix.
- [x] Final validation passed after the fix: format, lint and strict typecheck;
      domain 120/120; backend 37/37 plus 2/2 browser; public-local 37/37;
      development E2E 41/41; production preview 26 passed with 15 intentional
      development-only skips. Build passed; the 558.19 kB main-chunk warning
      remains tracked for Phase 10.
- [x] 07.5A Protected admin product listing queries (2026-12-13)
      with authorization, search, category/publication/stock/offers filters,
      cursor pagination and compact listing DTOs.
- [x] 07.5B Admin product listing UI implemented locally. RTL mobile/desktop
      listing uses `listAdmin`, debounced search, filters, sorting and cursor
      pagination. Targeted UI regressions passed at 360 px dark and 1440 px
      light.
- [x] 07.5C Listing verification passed with isolated fixtures: 19/19 targeted
      product tests, 5,000 synthetic rows, combined filters/search/sorting,
      cursor pagination, lifecycle/reactive expectations and no duplicate/missing
      sparse matches. Complete validation passed; build retained the 558.39 kB
      warning for Phase 10. No live mutations or Cloudinary operations.
- [x] Owner visual acceptance passed 8/8 in external Chrome on 2026-12-13.
- [x] 07.6A Offers, stock and pricing backend approved at `8f40254`.
      Added protected `products.updateCommerceAdmin`: a revision-checked,
      transactional partial patch for price, oldPrice (nullable), stock,
      isOffer and optional Amazon/Jumia links. It reuses the existing media
      guard, publication context, `normalizeProduct`/`saveProductDomain`
      validators and the summary/grant projection, so integer piastres,
      oldPrice > price, HTTPS marketplace hosts, stock-based availability
      and virtual offers stay unchanged. Focused authorization, validation,
      stale-revision, missing-product and projection/offers consistency tests
      were added. `npm run typecheck` and `npm run lint` passed; targeted
      `npm run test:domain -- tests/domain/product-management.test.ts` passed
      21/21. No UI, live database, Cloudinary, full regression or 07.6B work.
- [x] 07.6B Quick commerce editing in the admin listing (2026-12-14, base
      `8f40254`). Inline editor reuses `getAdmin`, the shared EGP/piastre
      parsing and `updateCommerceAdmin` for price, old price, stock, offer flag
      and optional links, with clearing via blank values, disabled submission,
      Arabic validation/stale messages and reactive row updates. The listing
      now shows discount percentage and stock status. Filters, search, sorting
      and cursor pagination are unchanged; no bulk actions or new backend
      logic. `npm run typecheck` and `npm run lint` passed. Targeted Playwright
      `admin-product-commerce` plus `admin-product-list` passed 4/4 at 360 px
      dark and 1440 px light using the existing local Vite server through a
      temporary config that was removed. No live mutations, Cloudinary, build,
      full regression, commit or deployment. 07.6C not started.
- [x] 07.6C Quick commerce verification (2026-12-14, base `98baa16`).
      Added two focused domain regressions proving quick edits match full-editor
      results for product, summary and grant; update listing stock/offers
      filters, `productSummaries`, `publicationGrants` and public `listOffers`
      reactively; hide links at zero stock; and keep gallery images and media
      reference counts unchanged on success and on stale rejection.
      Complete validation passed: format, lint, strict typecheck, build
      (558.39 kB tracked warning), domain 126/126, backend 37 checks plus 2/2
      browser, public-local 37/37, development E2E 45/45, production preview 26
      passed with 19 intentional development-only skips. Owner acceptance in an
      external browser over the synthetic fixture passed 8/8 on 2026-12-14
      (external Edge because Chrome was not installed); the temporary harness
      was removed and no live data or provider state changed. No live mutation,
      Cloudinary operation, schema change, commit, push or deployment. 07.7 not
      started.
- [x] 07.7A Website settings backend approved at `a628703`. Added the
      missing protected `settings.getAdmin` (read of the single `site` row) and
      `settings.saveAdmin` (write through `protectedCatalogMutation`, so
      `requireAdmin` and the catalog-writable gate apply). `saveSettingsDomain`
      was extracted in `catalog.ts` so the internal pipeline and the new admin
      mutation run identical trimming plus `settingsEmail`/`normalizeSocialLink`
      (extracted unchanged in `validation.ts`), HTTPS/social-link and phone
      validation, singleton duplicate guard and banner-image validation. Public
      `settings.getPublic` and its DTO are untouched, so public reads stay
      reactive and expose only public fields. Focused tests (4/4) cover
      authorization and empty defaults, normalization, public separation,
      clearing optional values, invalid contact/link/banner inputs and the
      duplicate guard. `npm run typecheck` and `npm run lint` passed. No UI,
      schema change, live mutation, Cloudinary, full regression, commit or
      deployment. 07.7B not started.
- [x] 07.7B Website settings UI approved at `a465057`. Arabic RTL form at
      `/admin/settings` for banner title/alt, phone, WhatsApp, email and dynamic
      social links, reusing server validators client-side and
      `settings.saveAdmin` with `expectedUpdatedAt` optimistic concurrency
      (`STALE_SETTINGS` + reload). Banner uploads reuse the approved media
      lifecycle (authorize `banner`, direct upload, finalize, reserve as
      settings/site); the server binds `bannerAssetId` to verified metadata and
      clears on `null`, with reservation release on abandon/replace and
      replaced-asset release only after save. Unsaved changes are guarded and
      submissions are single-flight. Verified `npm run typecheck`, `npm run
lint`, domain settings 5/5 and targeted Playwright `admin-settings` 2/2
      at 360 px dark and 1440 px light (temporary config removed). No live
      mutation, real Cloudinary call, schema change, full regression, commit or
      deployment. 07.7C not started.
- [x] 07.7C Settings verification (2026-12-14, base `a465057`). Added two
      focused domain regressions proving admin/public consistency, the exact
      seven-field public DTO, banner preservation on invalid and stale saves,
      reference protection on deletion, release-after-replacement and abandoned
      reservation cleanup. Complete validation passed: format, lint, strict
      typecheck, build (558.78 kB tracked warning), domain 133/133, backend 37
      checks plus 2/2 browser, public-local 37/37, development E2E 47/47 and
      production preview 26 passed with 21 intentional development-only skips.
      Owner fixture acceptance: steps 1–5, 7 and 8 passed manually (7/8) in
      external Edge; step 6 (banner upload) is automated fixture acceptance via
      the existing Playwright interception (2/2) because the manual harness has
      no `/fixture-upload/*` interceptor — a harness limitation, not an app bug,
      and no request reached Cloudinary. Owner live banner lifecycle then exposed
      a reference-integrity bug (ordinary saves released the retained banner
      asset); fixed minimally in the settings-page release condition plus a
      server-side `releaseAttachment` guard for the published banner, with
      before/after regression evidence. A read-only follow-up found the cleanup
      lifecycle gap: detached banners were never deleted. Implemented the
      smallest fix: `media.cleanupDetachedBanner` reuses the existing
      deletion-request worker with the shared 24-hour upload grace, abandoned
      banner tickets are scheduled from `authorizeUpload`, and a successful
      settings replacement/removal detaches the previous banner through
      `catalogDomain.detachSettingsBanner` and schedules cleanup while
      failed/stale saves never queue it. The worker guards active reservations,
      the published banner and assets referenced by value; product media
      behaviour is unchanged and cleanup is idempotent/retry-safe. Focused
      domain regressions added: replacement/removal queued only after grace with
      idempotent repeats, protection of reservations/published/referenced assets
      and abandoned banner-ticket grace. Owner live retest passed 5/5 for upload,
      save, persistence, repeated save plus metadata edits (asset stayed
      `attached`/1 `settings`/`site`) and restoration 5/5. Read-only state:
      settings empty, no attached assets, both test assets `verified`/0 with no
      deletion requests; provider deletion pending until exact-asset lookups —
      old banner eligible `2026-12-15 01:45:49` local, second banner
      `2026-12-15 02:20:31` local. Final validation after both fixes: format,
      lint, strict typecheck, build (558.78 kB tracked warning), domain 136/136,
      backend 37 checks plus 2/2 browser, public-local 37/37, development E2E
      47/47, production preview 26 passed with 21 intentional development-only
      skips. Local Checkpoint recorded in Git history. No live mutation, forced
      cleanup, manual Cloudinary deletion, schema change, push or deployment.
      07.7D and 07.8 not started.
- [x] 07.8B integration polish (2026-12-14, base `3378f0a`). Product edit routes
      now keep «المنتجات» highlighted and show its label in the shell header;
      category editing gained the same `useBlocker`/`useBeforeUnload` guard as
      the product and settings forms; the stale «منتج جديد» description was
      corrected. The redundant incomplete «العروض» and «المخزون» navigation
      entries and their placeholder routes were removed (commerce editing stays
      in the products listing and commerce editor). Added targeted Playwright
      regressions for product edit navigation/shell, category unsaved-change
      blocking and banner upload failure; settings navigation blocking remains
      covered by the existing settings spec at both widths. Verified
      `format:check`, `lint`, strict `typecheck` and targeted Playwright
      (`admin-settings`, `admin-product-form`, `admin-category-refresh`) 11/11.
      No live mutation, Cloudinary operation, schema change, full regression,
      commit, push or deployment. Local checkpoint `53163a6`; 07.8C not started
      at that point.
- [x] 07.8C final admin verification (2026-12-14, base `53163a6`). Complete
      suite passed on the final tree: `format:check`, `lint`, strict
      `typecheck`, build (558.02 kB Phase 10 warning), domain 136/136, backend
      37 checks plus 2/2 browser, public-local 37/37, development E2E 50/50 and
      production preview 26 passed with 24 intentional development-only skips.
      Verified Phase 07 coverage end to end (shell/auth/navigation, categories,
      product media, product forms/publication, listing, commerce, settings and
      banner lifecycle), server-side authorization on protected functions, and
      that production admin routes expose only the five implemented
      destinations. `AdminSectionPage` remains only in the development layout
      preview. Reviewed all 24 preview skips: synthetic fixtures,
      source-module measurement and the dev-only preview; no production admin
      flow is skipped. Two verification-driven fixes:
      `frontend-foundation` now derives nav/destination expectations from
      `adminNavItems`, and dashboard quick actions no longer show «غير مكتمل» on
      completed destinations. Dashboard metrics stay deliberately pending (07.1
      scope, not required). Added a concise owner-operated acceptance checklist
      to `HANDOFF.md`. Pending banner cleanup verification and Phase 10 bundle
      optimization remain. No live mutation, Cloudinary operation, schema
      change, completion commit, push or deployment. Phase 08 not started.
- [x] Post-acceptance input comfort polish (accepted). First
      review found the actual defect was external label-to-control spacing:
      wrapping labels used `space-y-*` with inline spans, so the stack margin
      did not apply and the focus ring nearly touched the label. Kept the
      improved shared `Input` (`min-h-11 px-3 py-2`) and changed every wrapping
      field label on categories, product filters, commerce, gallery and settings
      to `flex flex-col gap-2 text-sm`, giving 8 px before inputs, textareas and
      selects. Product creation form untouched. Verified computed 8 px gap, 5 px
      ring clearance, no focus box shift, RTL/LTR, 360 px dark and 1440 px
      light; format, lint, typecheck and targeted Playwright 21/21 passed. No
      design token, backend, functionality, commit, push or deployment change.
      Owner visual acceptance passed 4/4; Phase 08 not started.
- [x] Phase 07 final owner acceptance (2026-12-14). Functional acceptance 8/8
      and visual acceptance 4/4 passed. Final complete validation on the
      accepted tree: format, lint, strict typecheck, build (558.02 kB Phase 10
      warning), domain 136/136, backend 37 checks plus 2/2 browser, public-local
      37/37, development E2E 50/50 and production preview 26 passed with 24
      intentional development-only skips. Local completion checkpoint
      `feat: finalize admin dashboard and owner acceptance`. Pending banner
      cleanup verification and Phase 10 optimization remain; nothing pushed or
      deployed and Phase 08 not started.
- [x] Product listing and banner/contact settings (UI) — obsolete checklist
      entry: delivered in 07.5B (listing), 07.6B (commerce editor) and 07.7B
      (settings/banner). No remaining 07.7D scope; closed without a new phase.

## 08 — Storefront

- [x] 08.1 — Storefront primitives and helpers (2026-12-14, base `49d34a3` on `feature/storefront-integration`).
      Implemented `ProductCard`/`ProductCardSkeleton`, reusable 20-item cursor
      pagination (`PaginatedProductGrid` + `src/lib/pagination.ts`) handling
      empty non-final pages, duplicate load-more guards, `INVALID_CURSOR`
      recovery, errors and unavailable backend, shared WhatsApp/tel helpers
      (`src/lib/whatsapp.ts`), basic document metadata helpers
      (`src/lib/document-meta.ts`) and optional `aspectRatio`/`fit` container
      support on `ProductImage` without inventing intrinsic dimensions. Added
      focused regressions in `tests/domain/storefront-helpers.test.ts` (5/5)
      and `tests/storefront-primitives.spec.ts` (3/3 in Edge at 360 px dark,
      1440 px light, and edge states). Verified `typecheck`, `lint`,
      `format:check`, targeted Vitest and targeted Playwright. No page
      integration, 08.2 work, live mutations, Cloudinary operations, full
      regression, commit, push or deployment.
- [x] 08.2 — Banner and public website settings (2026-12-14, working tree after approved checkpoint `ac16b7e` on `feature/storefront-integration`).
      Connected `HomeBanner` and `SiteFooter` to one reactive
      `settings.getPublic` subscription owned by `PublicLayout`, exposed it to
      storefront routes through the outlet context, and reused `ProductImage`
      plus shared phone/WhatsApp helpers. Added loading, empty, error and
      unavailable-backend fallbacks with hidden optional fields and stable
      16:9 banner layout. Verified `typecheck`, `lint`, `format:check`,
      targeted `tests/domain/public.test.ts` (5/5) and targeted
      `tests/storefront-settings.spec.ts` (3/3 at 360 px dark, 1440 px light,
      and unavailable backend). No live database mutations, Cloudinary
      operations, full regression, commit, push or deployment.
- [x] 08.3 — Storefront catalog integration (2026-12-14, working tree after approved checkpoint `7549337` on `feature/storefront-integration`).
      Connected homepage latest and offers grids to `listLatest` and
      `listOffers`, implemented the cursor-paginated offers route, and
      implemented category detail pages with `getBySlug` plus
      `listByCategory`. Reused shared product cards/images and document SEO
      helpers, with optional category images/descriptions and reactive 20-item
      pagination. Added focused responsive/fallback regressions for ready,
      empty, error, not-found and unavailable-backend states. Verified
      `typecheck`, `lint`, `format:check`, targeted `public.test.ts` (5/5) and
      targeted `storefront-catalog.spec.ts` (3/3). No live mutations,
      Cloudinary operations, backend changes, full regression, completion
      commit, push or deployment.
- [x] 08.4 — Product details (2026-12-14, working tree after approved checkpoint `ee114a6` on `feature/storefront-integration`).
      Connected `/products/:slug` to `products.getBySlug`, with an accessible
      primary-image/thumbnail/keyboard gallery, product and commerce fields,
      category, colors, offer/discount, stock and availability. Added positive-
      stock Amazon/Jumia links and shared-settings WhatsApp inquiry for both
      positive and zero stock. Reused `ProductImage`, `formatEgp`,
      `discountPercent` and document SEO helpers with loading, error,
      unavailable and not-found states. Verified `typecheck`, `lint`,
      `format:check`, targeted public/storefront helpers (10/10) and targeted
      `storefront-catalog.spec.ts` (4/4). No live mutations, Cloudinary
      operations, full regression, completion commit, push or deployment.
- [x] 08.5 — Phase 08 storefront acceptance verification (2026-12-14, working tree after approved checkpoint `0f1126d` on `feature/storefront-integration`).
      Updated isolated fixtures for the final public layout query surface and
      verified the complete public route integration without live mutations.
      Full validation passed: `typecheck`, `lint`, `format:check`, production
      build, 12 domain test files/141 tests and 60 Playwright Edge-capable
      fixtures. Verified reactive settings/categories/products, 20-item bounded
      pagination, visibility/publication, commerce/stock/purchase behavior,
      gallery keyboard navigation, SEO, RTL, themes and fallback states.
      Interactive owner acceptance and live read-only integration steps are
      prepared below for external Edge; neither is automated by this phase.

- [x] Remaining Phase 08 validation (2026-12-14): Backend smoke passed
      37 public checks plus 2/2 Edge browser checks. Public-local passed
      37/37. Production preview passed 26/26 applicable checks with 36
      intentional fixture/development skips. Owner acceptance passed 12/12
      after the fixture refresh fix; targeted refresh regressions passed 2/2.
      Existing local Convex read-only smoke returned health `ok`, six public
      categories, empty public settings and an empty bounded latest page.
      Read-only browser smoke confirmed home/category/offers/not-found routes.
      No live mutation, upload or Cloudinary operation was performed.
- [x] Final Phase 08 owner acceptance (2026-12-14): Isolated external Edge
      acceptance passed 12/12. Live owner-operated admin-to-storefront
      acceptance passed 12/12 for draft/publish/price/stock/offer/category/
      unpublish/deletion and banner/contact restoration. Final read-only Convex
      checks confirmed original settings restored, six categories present and
      no published products remaining from the temporary test. Preserved 36
      intentional production-preview skips, pending banner cleanup, Phase 09.5
      scope approval and Phase 10 bundle optimization.

### Owner acceptance preparation

- Interactive isolated acceptance: run
  `PLAYWRIGHT_CHANNEL=msedge npx playwright test tests/storefront-catalog.spec.ts tests/storefront-settings.spec.ts tests/storefront-primitives.spec.ts tests/public-category-visibility.spec.ts --headed --reporter=line`.
  Inspect 360 px/dark and 1440 px/light, category visibility, offers,
  product gallery keyboard controls, settings/footer, empty/error/offline
  states and 20-item pagination. All fixtures are synthetic and perform no
  database or Cloudinary writes.
- Separate live read-only integration: open the approved local or hosted
  storefront only after backend access is confirmed. Verify `/`, `/offers`,
  one visible category, one published product and `/products/:slug` with
  existing owner data. Confirm banner/settings update reactively, inactive
  categories and drafts stay hidden, purchase links appear only above zero
  stock, WhatsApp appears when configured, and direct refresh works. Do not
  edit, upload, publish, delete or restore data in this step.

### Minimal owner-operated live admin-to-storefront checklist

- Open `/admin` and the public storefront in separate tabs after owner
  authorization.
- Make one non-destructive real-content edit: change a category or publish one
  existing prepared product, and optionally update existing settings text.
- Verify in the storefront tab that the published/category change appears
  reactively and an unpublished/draft record remains hidden.
- Open `/categories/:slug` and `/products/:slug`, including direct refresh,
  for the changed record. Verify price/discount/stock, WhatsApp and purchase
  links only match the live stock state.
- Revert or restore the real record and settings after verification if the
  owner wants the original state. Do not upload or delete Cloudinary assets
  in this checklist. Stop after one record/category/settings pass.
- [ ] Home, category images and descriptions, virtual offers, paginated product grids, product details, gallery, marketplace links, WhatsApp, stock, footer, and basic SEO. Hide marketplace buttons at zero stock and keep configured WhatsApp inquiries available. Gate: public navigation and content visibility work.

## 09 — Additional features

- [x] 09.1 Arabic search UI connected to `api.products.searchByName` with bounded 20-item pagination, both themes, RTL layout, and accessible results grid. Search terms persisted in URL query parameters (`/search?q=term`). Direct URLs, refresh, and browser back/forward navigation supported. Empty queries and invalid cursors handled. Debounced requests where applicable. Gate: all approved launch features tested.

- [x] 09.2A Shared reactive localStorage favorites on cards and details. Reject a 21st unique ID with Arabic feedback and preserve existing IDs. Handle malformed data, memory fallback, keyboard navigation and cross-tab updates.
  - 2026-12-14 verified npm run typecheck, lint, format:check and build (Phase 10 chunk warning). npm run test:domain -- tests/domain/favorites.test.ts passed 10/10. npm run test:e2e -- -c tests storefront-favorites.spec.ts passed 6/6 with temporary Edge and localhost overrides removed after testing. See HANDOFF.md for changed files.

- [x] 09.2B Favorites page with saved order, explicit unavailable-item removal, bounded batch lookup, SEO, loading, empty, offline and retry states. Files listed in HANDOFF.md.
  - 2026-12-14 npm run typecheck, npm run lint and npm run format:check passed. npm run test:domain -- tests/domain/favorites.test.ts passed 10/10. npm run test:e2e -- -c tests storefront-favorites.spec.ts passed 12/12 with temporary localhost and Edge overrides removed after testing. Includes RTL at 360px dark and 1440px light.

- [x] 09.3 Related products on valid details pages via one bounded `api.products.listRelated` subscription. See HANDOFF.md for files.
  - 2026-12-14 passed npm run typecheck, npm run lint and npm run format:check. `npm run test:domain -- tests/domain/public.test.ts -t "drops inaccessible|continues through"` passed 2/2 selected. `npm run test:e2e -- -c tests storefront-favorites.spec.ts -g related` passed 5/5 including 360px dark and 1440px light, stale results, favorites, missing product, empty and error states. Temporary Edge and localhost overrides removed.

- [x] 09.4A Product sharing with native, clipboard and manual copy paths. See HANDOFF.md for files.
  - 2026-12-14 npm run typecheck, npm run lint and npm run format:check passed. `npm run test:e2e -- -c tests storefront-sharing.spec.ts` passed 7/7 in Edge with mocked APIs, including cancellation, permission errors, canonical URLs, WhatsApp isolation and RTL at 360px dark and 1440px light. Temporary Edge and localhost overrides removed.

- [x] 09.4B automated audit and isolated acceptance preparation (2026-12-14). See HANDOFF.md for changed files and query bounds.
  - npm run typecheck, lint, format:check and build passed with the known bundle warning. npm run test:domain passed 151/151, test:backend passed 37 checks plus 2/2 browser tests and test:public-local passed 37/37.
  - npm run test:e2e via a temporary Edge runner reused local Vite. Development passed 92/92. Initial preview exposed a stale search assertion. After correction the full preview passed 26 with 66 intentional skips. Additional RTL keyboard and layout checks passed 6/6 across three widths and both themes.
  - npm run test:performance hit EBUSY after measurement. Following verified cleanup and report recovery (HANDOFF.md), `npm run test:performance -- --resume d4c14088-7071-41a4-b843-82c274558eea` passed the original paired comparison.
  - `node tests/owner-review.mjs --check-clipboard` verified the real clipboard fallback in external Edge and opened the isolated owner session. Native device sharing remains unverified.
- [x] 09.4B Owner approved 12/12 manual checks on 2026-12-14. The isolated Edge fixture made no live data changes. Confirmed sessions closed and removed temporary logs and browser test output. Pending banner cleanup verification is unchanged.

- [ ] 09.5 Professional UI/UX redesign & polish (pending final scope approval)

## 09.5 — Storefront only (admin and login excluded)

- [x] 09.5A Audit approved with revised scope.
- [x] 09.5B Amazon-inspired visual direction approved.
- [x] 09.5C Storefront tokens and components. On 2026-12-14 npm run typecheck, npm run lint and npm run format:check passed. Targeted npm run test:e2e with storefront-foundation.spec.ts passed 4/4 in Edge against local Vite. Verified scoped component styles, contrast pairs, target sizes, input spacing, RTL and reduced motion.
- [x] 09.5D Header, search, navigation and footer. On 2026-12-14 npm run typecheck, npm run lint and npm run format:check passed. Targeted Playwright Edge passed 22/22 plus 15/15 with overlap, including both themes at 320/375/768/1024/1440px. Admin isolation checked with disconnected login and development preview.
- [x] 09.5D focused fixes. Verified search group focus, neutral dark palette and compact category wrapping. npm run typecheck, lint and format:check passed. Local Edge 22/22 passed including both themes at 320/360/375/768/1024/1440px.
- [x] 09.5D owner visual acceptance passed 8/8 after the four-column mobile grid fix. Targeted Edge 15/15, typecheck, lint and format check passed.
- [x] 09.5E Homepage and banner implementation over 9b1a907. npm run typecheck, npm run lint and npm run format:check passed. Targeted isolated Edge passed 28/28 including six widths in both themes, optional banner fields and independent 20-item pagination.
- [x] 09.5E image-only banner and compact category fixes. Targeted Edge 37/37 at 320/360/375/768/1024/1440 in both themes. npm run typecheck, lint and format:check passed.
- [x] 09.5E owner approved the banner, 8px mobile navigation top padding and compact category headers without public category images.
- [x] 09.5F Product cards and listing pages implemented. npm run typecheck, lint and format:check passed. Targeted isolated Edge passed 36/36 including 320/360/375/768/1024/1440px in both themes.
- [x] 09.5F owner visual acceptance passed 10/10 in the populated listings fixture.
- [x] 09.5G Product details and gallery. Resumed interrupted session over approved 09.5F checkpoint 64e2435 on additional-features; recovered all partial ProductGallery/product-details-page/product-share/related-products/storefront-details-spec changes intact and added only formatting cleanup, documentation and owner-review verification. Local checkpoint committed at `8d7ab6c` (`feat: redesign product details and image gallery`) on additional-features. npm run typecheck, lint and format:check passed. Targeted Edge passed 12/12 details + 24/24 favorites+sharing + 4/4 catalog + 6/6 owner-acceptance+primitives at 320/360/375/768/1024/1440px in both themes via the existing localhost Vite and the temporary untracked .detail-local.mjs runner (removed). Opened node tests/owner-review.mjs --details with isolated populated and sold-out product tabs in external Edge for owner visual acceptance; close all review tabs to exit. No completion commit, push or deployment; 09.5H requires separate approval.
- [x] 09.5H Final visual and functional acceptance. Audit of all DESIGN_SYSTEM.md requirements completed against all public pages in both themes at 320/360/375/768/1024/1440px (neutral charcoal dark theme, compact mobile navigation, search focus, optional banner title, category headers without images, product cards, galleries, search, favorites, sharing, purchase links, pagination, WCAG AA contrast, RTL, keyboard accessibility, 44px touch targets, reduced motion). Admin dashboard and login compared against pre-redesign checkpoint a8f38e3 — zero changes confirmed. No backend/security/query/business logic regressions. Complete validation suite passed: typecheck, lint, format:check, build (687.88 kB main chunk tracked for Phase 10), domain 151/151, backend 37/37 plus 2/2 browser smoke, public-local 37/37, Playwright development 144/144 and production preview 28 passed with 116 development-only skips. Final interactive owner acceptance in external Edge with populated isolated fixtures via node tests/owner-review.mjs (populated product + sold-out product + alternate landscape image) passed 8/8; temporary session closed, permanent fixtures retained. Completion checkpoint `feat: finalize professional storefront redesign and owner acceptance` created on additional-features.

## 10 — Testing/optimization

Phase 10 sequence (each phase requires separate owner approval):

- [x] **10.1 Admin dashboard metrics** (complete and owner-approved on `testing-optimization` over `b3c8bc5`; local checkpoint `feat: integrate transactional dashboard metrics and Latin digit formatting`; dashboard visual acceptance 4/4, Latin digit formatting acceptance 5/5, live dashboard acceptance 4/4; owner-authorized local stats initialization: rebuild `ready` and verify `verified` with 6 zero category summaries). Approved definitions: Total = all products including drafts; Published = all administratively published products including hidden categories; Out of stock = published products with zero stock; Active offers = published offers in visible categories including out-of-stock; Category summaries = total and published counts for every category with visibility status (`isActive`, sync checkpoint clear, non-reserved slug).
  - Verified implementation: transactional `catalogStats`/`categoryStats` counters with stale/rebuilding fail-safe behavior, legacy empty-catalog category initialization, `products.dashboardMetrics` protected bounded reactive query (measured 7 reads empty / 14 reads populated, 0 writes), bounded resumable rebuild/verify internal mutations in `catalogMaintenance`, Arabic RTL dashboard UI with exact zero/loading/stale states and category visibility labels. `npm run typecheck`, `npm run lint`, `npm run format:check` passed; targeted Vitest 59/59 (new dashboard-metrics 7/7); targeted Playwright 4/4 in Edge with styled AdminShell/Cairo/ThemeProvider for populated and zero-count fixtures in both themes. External Edge reopened with four isolated fixture tabs (populated light/dark, zero light/dark) after the fixture-only fix. Read-only local backend check found 0 products, 6 active settled categories, compact read state, empty stats/task tables; no live rebuild/verify or mutation, build or full regression; no new dependencies, cron, migrations, Cloudinary operations, commit, push or deployment. Owner-approval-only initialization/rebuild/verification commands are recorded in `HANDOFF.md#101-implementation-and-verification`. See same handoff for measured document costs and restore guidance.
  - Formatting follow-up (owner approved Latin digits 0–9 after dashboard acceptance 4/4): centralized explicit-`latn` `formatNumber`/`formatPercent` in `src/lib/numbers.ts` and `formatEgp` in `src/lib/currency.ts`, applied to prices, discounts, stock, dashboard/category counts, gallery counters, progress and static UI numerals with `<bdi dir="ltr">` isolation; Arabic labels, EGP, Cairo, RTL, stored data, validation and backend unchanged. `npm run typecheck`, `npm run lint`, `npm run format:check` passed; targeted Vitest 52/52; targeted Edge Playwright 36/36 + 15/15 + 1/1; external Edge reopened with eight isolated tabs (both themes; dashboard/admin products/storefront listing/details) with Cairo/styles/theme and Latin digits verified. Owner Latin digit formatting acceptance approved 5/5. No commit, push, deployment, Cloudinary or 10.2.
  - Local statistics initialization (owner-authorized 2026-12-16 on `testing-optimization` at `b3c8bc5`, deployment `local:local-rich_time-richtime`): confirmed 0 products and 6 active settled categories before mutation. Ran `catalogMaintenance:rebuildStatsBegin` -> `rebuildStatsStep` until `ready` (processed 0, categories 6, totals all 0), then `verifyStatsBegin` -> `verifyStatsStep` -> `verified` (processed 0). Read-only post-check: `catalogStats` one `ready` revision 1 zero row; `categoryStats` 6 rows for gifts, mens-bags, perfumes, stationery, toys, womens-bags all total/published/offers 0 matching active settled categories; `catalogStatsTask` empty. Before/after hashes unchanged for products (0), categories (6), siteSettings (1), mediaAssets (14), mediaDeletionRequests (11), productSummaries (0), publicationGrants (0) and users (1). No unrelated mutation, reset, Cloudinary operation or deployment at initialization. Actual admin dashboard opened in external Edge and live dashboard acceptance passed 4/4. Local checkpoint `feat: integrate transactional dashboard metrics and Latin digit formatting` created on `testing-optimization`.
- [x] **10.2 Banner cleanup verification** (read-only on `testing-optimization` at checkpoint `7706c8e`, `local:local-rich_time-richtime`, 2026-12-16 16:48:50 local; both 24-hour grace periods expired Dec 15). Asset 1 `richtime/dev/k17es4e1fbnspm5p4910r7zh5x8m0tg4`: `mediaAssets` status `deleted`, `referenceCount` 0, no reference fields; deletion request `k57cksmhd3109jhm1f1kmragcx8m61vm` `completed` retryCount 0; products/categories/settings/other-asset references 0; exact Cloudinary Admin API lookup HTTP 404 `Resource not found`. Asset 2 `richtime/dev/k17e1fhw34vw3s3szqv921rbh58m3qva`: `mediaAssets` status `deleted`, `referenceCount` 0, no reference fields; deletion request `k57b8vdkzhb20tsx9eftm4wfj18m6by1` `completed` retryCount 0; all references 0; exact Cloudinary Admin API lookup HTTP 404 `Resource not found`. Global: 14 assets, 0 attached/dangling, 11 deletion requests all completed, siteSettings banner null. No uploads, transformations, manual deletions, forced cleanup, DB mutations, billing/config changes, full regression, push or deployment.
- [x] **10.3A Image optimization assessment** (read-only on `testing-optimization` at base checkpoint `c6cdc8e`, `local:local-rich_time-richtime`, 2026-12-16; no implementation/uploads/transformations/live mutations/accounts/dependencies/config/billing/commit/push/deployment). Rechecked official Cloudinary facts: Free = 25 pooled credits (1 credit = 1 GB storage snapshot, 1 GB rolling-30-day bandwidth or 1,000 rolling-30-day transformations); every upload counts as a transformation (15,000 uploads in one 30-day window = 15 credits, re-upload counts again); each generated derivative counts, cached identical repeats do not re-charge while cached, and different URLs/parameter order/extensions count separately; `f_auto`/`dpr_auto`/`w_auto` can multiply derived assets, `fl_original` can bypass optimization, cached derivatives/backups count toward storage. Audited current code: browser re-encode ≤500 KiB/1,600 px/quality .86 with unused 250 KiB preferred target and unreachable >500 KiB shrink branch (rejects when all candidates exceed 500 KiB); server metadata verification authoritative and no eager transforms; only untransformed original URLs served with strict validator; ProductImage has lazy/eager priority, async decode, fallback and aspect-ratio box, but no `srcset` so `sizes` is inert and storefront calls omit intrinsic width/height; home marks banner plus 4+4 priority cards (up to 9 eager/high on home), offers 4, category/search 0, favorites 2, detail main image priority with lazy thumbnails/related. 15,000-image model: originals-only storage 2.15/3.58 GiB at 150/250 KiB; +1 small derivative est. 2.68/4.47 GiB (+25% assumption); uploads 15 credits, +1 fixed derivative up to +15 (30 total), +3 up to +45 (60 total); all uploads + all derivative first-generations cannot fit in one 30-day window. Existing product-view-only bandwidth scenarios (12.5k/250k/1.5M/6.4M requests/month) give small/typical/growth/worst 1.79/35.76/214.58/915.53 GiB at 150 KiB per request, and existing model excludes home/listing card impressions (100k visits × 15 requests/visit = 1.5M requests = 42.92 GiB at 30 KiB or 214.58 GiB at 150 KiB). Compared originals-only, one fixed on-demand ~320px variant (1 main original + 4×30 KiB thumbnails = 270 KiB vs 750 KiB at 150 KiB originals, −64%), and 3+/eager/auto/DPR variants (60 transform credits before storage/bandwidth; not recommended). Recommended lowest-cost path: originals-only now; zero-credit compression hardening, priority/LCP correction, intrinsic dimensions and cleanup first; add at most one fixed on-demand card variant only if measured full-site bytes cross the 70% credit target; no eager/auto/DPR/multi-width matrices. Any variant must be server-derived from verified public ID/version and a fixed transformation allowlist with strict URL tests, original fallback, never arbitrary client transformation strings. Acceptance criteria recorded in `HANDOFF.md#103a-image-optimization-assessment` (≤70% of 25 credits, staged 30-day uploads, quality review, priority/layout/network/security checks). No code or config changes; 10.3B requires separate approval.
- [x] **10.3B Image optimization** (zero-additional-credit; committed locally on `testing-optimization` at `a1130c2`, no push/deploy). See HANDOFF.md#103b-image-optimization for full details. Verified: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` passed; domain Vitest 159/159; Playwright image-compression measurement passed (all five synthetic fixtures ≤250 KiB preferred target and ≤500 KiB hard cap; detailed-texture 175,617 B → 67,211 B PNG); storefront-home 12/12 (banner `fetchpriority="high"` at six widths × two themes), storefront listings/catalog/favorites 33/33. Synthetic local fixtures only — non-representative of the real catalog; no Cloudinary uploads/transformations, no live mutations, no new dependencies, no backend/schema/config changes. Phase 10.4 not started. Native mobile sharing verification and remaining Phase 10 items preserved. Hardened browser compression in `src/lib/image-upload.ts`: `IMAGE_PREFERRED_OUTPUT_BYTES` (250 KiB) is now used — the smallest encoded candidate at or below 250 KiB is preferred, otherwise the smallest candidate at or below the 500 KiB hard cap, otherwise the previously unreachable staged downscale/re-encode fallback runs until compliant (long edge stays 1,600 px, dimensions ≤4096, source ≤15 MiB); WebP preference for opaque images and PNG for meaningful transparency preserved; all validation unchanged, upload authorization still `overwrite=false` with no eager/incoming transformation. Removed the dead >500 KiB shrink branch. Corrected LCP priority and removed excessive high-priority requests: home banner only (grids removed from 4+4 to 0), category/search/offers first card at 1 (offers was 4), favorites first 2 unchanged, detail main image priority with lazy thumbnails/related; `loading="lazy"` + `fetchPriority="auto"` kept for all non-critical images. Removed ineffective `sizes` (no `srcset`) from `ProductImage` and every storefront call site; stored intrinsic width/height are passed where available (admin gallery previews). Admin gallery and settings banner flows skip re-encoding and skip a duplicate upload when the same prepared file is re-selected. Secure Cloudinary delivery URL validation unchanged. Verified: `npm run typecheck`, `npm run lint`, `npm run format:check` passed; domain Vitest 159/159; Playwright image-compression measurement passed (all five synthetic fixtures ≤250 KiB preferred target and ≤500 KiB hard cap; detailed-texture 175,617 B → 67,211 B PNG); storefront-home 12/12 (banner `fetchpriority="high"` at six widths × two themes), storefront listings/catalog/favorites 33/33. Synthetic local fixtures only — non-representative of the real catalog; no Cloudinary uploads/transformations, no live mutations, no new dependencies, no backend/schema/config/build changes, no full regression. Phase 10.4 not started. Native mobile sharing verification and remaining Phase 10 items preserved.
- [x] **10.4 Bundle optimization & code splitting** (existing checkpoint `e7ece5a`, no push/deploy). Edge preview confirmed navigation, lazy chunks, direct loads, refresh and anonymous admin redirect. Live Google sign-in excluded. Removed the 500 kB main-chunk warning without raising `chunkSizeWarningLimit`. Changes: `src/app/app.tsx` — lazy-load `ProductDetailsPage`, `SearchPage`, `FavoritesPage` (non-initial routes) with `Suspense` fallbacks; `ProductDetailsPage` chunk 10.56 kB raw/3.78 gzip, `SearchPage` 1.77 kB/0.90, `FavoritesPage` 2.28 kB/1.18. Extracted `HeaderSearchBox` into `src/components/storefront/header-search-box.tsx` so `search-page.tsx` can be lazy-loaded independently of `SiteHeader`. `vite.config.ts` — added `build.rollupOptions.output.manualChunks` extracting `vendor-react` (react/react-dom/scheduler/use-sync-external-store) from the main chunk. Admin routes remain lazy-loaded (already split); no admin code in initial storefront load. Before: main chunk `index-*.js` 687.82 kB raw / 215.68 kB gzip (⚠️ over 500 kB), total initial JS 687.82 kB raw / 215.68 kB gzip. After: main chunk `index-TA_o7UWU.js` 148.59 kB raw / 49.75 kB gzip (no warning), total initial JS ~674.94 kB raw / ~214.87 kB gzip (0.38% gzip reduction, ~2% raw reduction). Verified: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` passed (no chunk warning); domain Vitest 159/159; Playwright storefront-home 12/12, listings/catalog/favorites 33/33 (45/45 total) at 320/360/375/768/1024/1440px both themes. Preserved auth, navigation, refresh, themes, RTL, SEO; no layout shifts or loading flashes on initial load. No new dependencies, backend changes, Cloudinary operations, live mutations, billing activation, push, or deployment. 10.5 not started.
- [x] **10.5A Convex scalability & resource assessment** Approved assessment committed locally at `59f5b89` (base `e7ece5a`). `npm run lint`, `npm run build` (includes typecheck) and `npm run test:domain -- tests/domain/convex-scalability.test.ts` passed (1/1). Isolated 5,000 products, six categories, 15,000 image references. Cursor separation, hidden and sparse results, protected draft mutations, internal stock edit and bounded counter rebuild/verification passed. See HANDOFF 10.5A for transaction metrics, Free limits, estimates and limitations.
- [x] **10.5B Targeted Convex resource optimization** Approved and committed at `18b32b2` over assessment checkpoint `59f5b89`. Hidden-category grants skipped and related reads bounded to the first four valid cards within eight candidates. Same ten-view mix read bytes fell 6.64% with unchanged writes and JSON sizes. `npm run test:domain -- tests/domain/convex-scalability.test.ts --pool=threads --reporter=verbose --disableConsoleIntercept` passed 1/1 before and after. `npm run test:domain -- --pool=threads` targeting public, summary-security, dashboard-metrics, maintenance and favorites passed 52/52 including sparse related rejection and recovery. `npm run format:check`, `npm run lint`, `npm run build` including `npm run typecheck` passed. See HANDOFF for estimates and limitations. No subsequent work included in that commit.
- [x] **10.6A Security audit and backup planning** Approved checkpoint `b5c278f` over `18b32b2`. [Severity, launch blockers, Free capabilities and isolated drill](RECOVERY.md). Read-only `npm audit --json --ignore-scripts` reported 0 advisories. Redacted pattern checks found no confirmed secrets. `npm run test:domain -- --pool=threads` targeting auth, oidc, media, summary-security, public, category-management, settings and product-management passed 87/87. No remediation, provider changes or recovery performed.
- [x] **10.6B Security hardening** Approved checkpoint `3901354` over `b5c278f`. Verified category sharing, ownership, rollback, replacement/deletion, stale references, banner binding, signature timing, replay, issuance limit, provider mismatch and late local changes, expired refresh, logout, revocation, allowlist changes, links, publication and counters. `npm run test:domain -- --pool=threads` targeting security-hardening, auth, oidc, media, summary-security, public, category-management, settings, product-management, dashboard-metrics and maintenance passed 125/125 in 11 files. `npm run typecheck`, `npm run lint`, `npm run build` passed. `npm run format:check` and `git diff --check` passed. Mocked provider only. See [remaining gates](RECOVERY.md).
- [x] **10.6C local backup and recovery checks** Base `3901354`. Read-only logical capture verified by `pwsh -NoProfile -File tests/recovery/verify-local.ps1 -Cut 20261216T171747Z` (two encrypted copies, 19 tables, 75 rows). `node tests/recovery/run.mjs` passed synthetic source and two empty targets, native and logical ZIP import, SHA-256, 26 PNGs, six failure cases, permissions, publication and counter repair. `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` passed. [Evidence and limitations](RECOVERY.md).
- [ ] **10.6C launch gate** Verify an independently recoverable offline copy and paired database and real Cloudinary original restoration in isolation with separate approval. Measure against accepted targets RPO ≤24 h and RTO ≤4 h and obtain owner sign-off. Neither target is guaranteed.

- [x] **10.7 local checks at 5591117** Approved 10.6C checkpoint (test: verify encrypted backup and isolated recovery). npm run typecheck, lint, format:check and build passed. npm audit --json --ignore-scripts returned zero known advisories. npm run test:domain -- --pool=threads passed 176/176 including publication, session expiry/revocation and allowlist, mocked media ownership/deletion, counters and scalability. npm run test:backend passed 37 native checks and 2 Edge tests.
- [x] Rechecked tests/recovery/verify-local.ps1 -Cut 20261216T171747Z on both same-profile encrypted copies (19 tables, 75 documents, 11,668 bytes each). Previous isolated restore covered only 12 products and 26 tiny originals. Clean Git baseline, ignored local environments and Convex config, placeholder template with only VITE_CONVEX_URL public, no confirmed secrets in tracked files, history or build.
- [x] **10.7A assessment** Approved baseline. Development 146 passed and 2 failed before 10.7B. Preview 28 passed and 120 skipped. Superseded by 10.7D results below.

- [x] **10.7B regression checks** Reproduced frontend-foundation.spec.ts:45 and admin-category-refresh.spec.ts:3 separately. Fixed the provider-free preview index and missing dashboard query fixture. Edge npm run test:e2e -- tests/frontend-foundation.spec.ts:45 tests/admin-category-refresh.spec.ts tests/admin-dashboard-metrics.spec.ts passed 7/7 including navigation, unsaved edits, exact and zero counts, visibility, themes, loading and stale data. npm run typecheck, lint, format:check and build passed. No full rerun. Approved at a87e2a6.
- [x] **10.7C local optimization and measurements** Mobile Edge preview, five cold samples per case per build. Populated vs empty medians respectively LCP 3204 → 2140 and 2616 → 2000 ms, CLS 0.043 → 0.055 and 0.781 → 0.614, lab interaction 224 → 176 and 208 → 64 ms, resource entries 27 → 24 and 14 → 11. Logo pair 3,077,899 → 93,884 bytes with original PNGs retained outside public. Initial JS gzip 212,845 → 185,296 bytes. Fixed dashboard tabular-nums class. See HANDOFF for profiling, methodology and limitations.
- [x] npm run typecheck, lint, format:check and build. Edge npm run test:e2e targeted 52/52 (frontend-foundation lines 7, 207, 324, admin-dashboard-metrics, admin-product-commerce, storefront-home, storefront-details, storefront-favorites line 50). No full regression.
- [x] **10.7C follow-up** Five runs per build per case, median CLS empty 0.614 → 0, sparse 0.521 → 0, populated 0.010 → 0. Maximum final 0.055. See HANDOFF for latency and JS trade-offs. Original cart PNG retained. Both Edge targets decoded /images/favicon.png and the build copy matched SHA-256.
- [x] **10.7C follow-up checks** npm run typecheck, lint, format:check and build. Edge npm run test:e2e targeted development 52/52 (frontend-foundation lines 7, 24, 156, 224, 341 and storefront catalog, home, settings suites), RICHTIME_PREVIEW=1 favicon 1/1. Includes staggered sparse, empty and populated loading transitions. Development fixtures logged simulated error paths and a duplicate createRoot warning. No full regression.
- [x] **10.7C owner acceptance** 7/7 including real mobile and accepted populated LCP of 2.54 s. Local checkpoint 9bf5c12.
- [x] **10.7D final regression** npm run test:domain -- --pool=threads passed 176/176 across 17 files (count confirmed with --maxWorkers=1). npm run test:backend passed 37 native checks and 2 Edge smoke tests in isolation. Full Playwright Edge development 150/150 and RICHTIME_PREVIEW=1 production build 29 passed / 121 intentional exclusions. Both runs had zero failed or flaky tests. No full-suite failures required fixes.
- [x] Preview exclusions all ran in development. Vite-only admin fixtures 25 (categories 2, dashboard 4, commerce 2, form 6, gallery 6, list 2, settings 3). Storefront source fixtures and instrumentation 90 (catalog 5, details 12, favorites 17, foundation 4, home 12, listings 12, primitives 3, search 5, settings 13, sharing 7). Other development-only cases were one protected layout route, one raw compression module, three owner fixture journeys and one category visibility fixture.
- [x] npm run typecheck, lint, format:check and build passed. npm audit --ignore-scripts --json returned zero known advisories. Real local read-only reconciliation, anonymous access denial, RTL and theme smoke checks, bundle and repository review recorded in HANDOFF. pwsh -NoProfile -File tests/recovery/verify-local.ps1 -Cut 20261216T171747Z verified A and B again (19 tables, 75 rows, 11,668 ZIP bytes per copy).
- [x] **10.7D owner acceptance** Approved. Phase 10 local development and testing are complete.
- [ ] **Production launch gates** Production requires real Cloudinary safety and paired recovery, independent off-device encrypted recovery, 5k/15k drill, Google production login and revocation, HTTPS device sharing and free-tier capacity validation under real usage. No Phase 11 authorization.

- [ ] Later testing and evidence: unit/integration/security targeted coverage, responsive, RTL, accessibility, performance and quota estimates; remove fixtures. Gate: lint/typecheck/tests/build pass; limitations documented.
- [ ] Verify actual native mobile sharing on a supported device in Phase 10 or on HTTPS staging. Confirm URL, cancellation and permission handling. Phase 09 verified the real clipboard fallback and mocked native outcomes.
- [ ] Retain manual database and Cloudinary image backup with verified restoration before production launch; monitor quota/free-tier limits and keep billing disabled unless explicitly approved.

## 11 — Production deployment

- [ ] Before production launch, complete a manual database and Cloudinary image backup and verify restoration.
- [ ] With owner deployment approval, recheck provider terms, usage limits, and billing behavior. Provision production configuration, deploy Convex and Cloudflare Pages, connect domain/TLS, and smoke test direct URLs and admin. Gate: live URL verified and no paid activation.

## 12 — Handover

- [ ] Hand over the verified database and image recovery procedure, owner access and credentials securely, maintenance and quota guide, and final acceptance. Gate: owner sign-off.

## Pending decisions

- Phase 05 and hosted deployment each require separate owner approval.
- Final admin authentication, account recovery, and provisioning in Phase 05. GitHub OAuth is a candidate.
- Exact image upload limits and app authorization expiry in Phase 06.
- Owner-provided banner copy, contact details, domain, and responsibility for preparing launch content. The administrator enters products manually. Bulk and Excel import are excluded.
- Price sorting, Excel export, advanced SEO, and dynamic social previews are deferred. Dashboard analytics and summary counts are addressed and approved in Phase 10.1.

## Current evidence

Phase 02 completed on 2026-12-09. Workspace: `D:\richtime`. Verified with Node.js 24.20.0, npm 12.0.2, and Git 2.54.0.windows.1.

- Created `src/main.tsx`, `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `.editorconfig`, `.gitignore`, `.node-version`, `.prettierrc.json`, and `.prettierignore`. Updated `AGENTS.md`, `README.md`, and all five planning documents under `docs/`.
- `npm install` succeeded with strict peer and engine checks. `npm ls --depth=0` verified the installed React, Vite, TypeScript, lint, and formatting dependencies.
- `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build` passed. The build generated `dist/index.html` and a JavaScript bundle under `dist/assets/`.
- `npm run dev` on port 5173 and `npm run preview` on port 4173 both returned HTTP 200 for the page and JavaScript entry. Headless Edge verified the rendered Richtime heading, Arabic placeholder message, `lang="ar"`, and `dir="rtl"` in both modes.
- At Phase 02 handoff, the Git repository was initialized locally and the npm lockfile was eligible for tracking.

### Phase 03

- Added the route tree, storefront shell, shared states, shadcn primitives, theme provider, design tokens, EGP formatter, Cairo license, and Playwright suite. Updated the npm manifest and lockfile, Vite and TypeScript settings, HTML entry, Git ignore, README, architecture, and design system.
- Verified `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build`. Playwright on locally installed Edge passed 10 tests on Vite dev and 10 on production preview. Browser widths were 360, 390, 768, 1024, and 1440 CSS pixels.
- Reviewed actual production preview screenshots at 1440px in light mode and 390px in light and dark modes. Calculated contrast for the text, focus, and control boundaries documented in `DESIGN_SYSTEM.md`.
- Existing `origin` was preserved. The Phase 03 implementation is in the working tree pending owner review. The later owner decision authorizing local backend development is recorded under Phase 04.

### Phase 03.1

- Reproduced the original five-column grid in Edge before changing it. At 320px, each card was about 53px wide with no page overflow. At 640px, icons and text shared a row inside 109px cards, which compressed the labels.
- Updated the category navigation and its existing Playwright tests. Before the category expansion, the mobile grid used six tracks with three cards followed by two. The tablet grid showed five cards in one row when the category container is at least 36rem wide. Both themes retain the two-row fallback in narrower tablet containers. Desktop displayed five equal cards aligned with the storefront container.
- Verified with 23 passing Playwright tests on Vite dev and 23 on production preview using Edge. The tests checked 320, 360, 390, 430, 640, 768, 1024, and 1440px in both themes, including row geometry, full-width alignment, RTL order, label clipping, card size, navigation, and visible keyboard focus. Checked the constrained tablet fallback in both themes.
- Captured and reviewed six local Edge screenshots at 390, 768, and 1440px in both themes. Files are in `playwright-report/phase-03.1/`. The frontend was subsequently merged before Phase 04.1.
