# Richtime handoff

## Current checkpoint

Phase 10.1 (Admin Dashboard Metrics) complete and owner-approved on `testing-optimization` at local checkpoint `7706c8e` (`feat: integrate transactional dashboard metrics and Latin digit formatting`, over base `b3c8bc5`). Phase 10.2 Banner Cleanup Verification executed read-only and verified 2/2 assets deleted. Phase 10.3A Image Optimization Assessment completed read-only at base checkpoint `c6cdc8e`. Phase 10.3B Image Optimization implemented and committed locally at `a1130c2` (`perf: optimize image compression and loading priorities`), no push/deploy. Phase 10.4 checked at existing local commit `e7ece5a`. Phase 10.5A approved and committed at `59f5b89`. Phase 10.5B approved and committed locally at `18b32b2`. Phase 10.6A approved at `b5c278f`. Phase 10.6B approved at `3901354`. Phase 10.6C local drill approved at 5591117, paired provider recovery outstanding. No push or deployment. No new dependencies, cron jobs, automatic migrations, unauthorized mutations, manual deletions, forced cleanup, Cloudinary uploads/transformations, billing or configuration changes. The owner-approved metric definitions and revised Phase 10 sequence are recorded in `docs/TASKS.md`.

### 10.7D Final regression and acceptance (approved locally)

10.7C approved, owner visual review 7/7 including real mobile. Local checkpoint `9bf5c12` (`perf: optimize mobile performance, layout stability and favicon`). Only HANDOFF.md and TASKS.md changed afterwards. All local regression gates passed, no unexplained failures. The owner approved 10.7D. Phase 10 local development and testing are complete. No production sign-off, push, deployment or Phase 11 authorization.

- Restored the cached matching Convex binary against the existing SQLite and storage on 3210/3211, verified instance identity and reused preview on 4173. No reset, sync, live application writes or configuration changes. Closed the browser fixture session and removed the temporary comparison build. Playwright managed its dev server. Production preview read the real local backend.
- Read-only reconciliation found one ready catalog counter, zero total/published/out-of-stock/offer counts, six matching zero category counters, no products, summaries, grants or maintenance tasks. All six active categories visible. Both listings empty and public settings matched the single stored record, with no banner. All 14 media rows have owners and zero references. Local API includes category attachment and deletion guard. Guest dashboard access denied. Verified underlying dashboard records, not a signed-in Google session. Populated counters, publication, media ownership, deletion, expiry, revocation and allowlist paths were exercised in isolation.
- Edge preview checked actual local WebSocket connectivity, settings contact link, seven navigation entries, empty states, no remaining placeholders or horizontal overflow, RTL, both logo variants and 64 px favicon at 390 dark and 1440 light. Full totals and exclusions in TASKS. Build confirmed unchanged five initial scripts (583,127 raw / 185,379 gzip bytes). Retain the five-run measurements below, not a new benchmark. Owner accepted the populated 2.54 s LCP exception (+40 ms). Median CLS zero in all three cases, lab interaction 104 / 80 / 120 ms empty / sparse / populated. Real-device visual acceptance does not verify HTTPS sharing.
- Both same-profile encrypted backups passed integrity again. Clean baseline, lockfile tracked, local environment and Convex config ignored, only the public Convex URL exposed by the template. Before release verify separate production secrets and URLs, OAuth callbacks and allowlist, owner/time index, Cloudflare Pages dist output, SPA fallback, domain/TLS and smoke checks. Billing stays disabled.
- **Launch remains blocked** on real Cloudinary hardened operations and paired original recovery, independent off-device encrypted recovery, timed 5,000-product / 15,000-image restore, production Google authentication and real session revocation, native mobile sharing over HTTPS, and observed production usage versus current free-tier limits. The medium model exceeds the documented database I/O allowance. RPO ≤24 h and RTO ≤4 h remain targets.

### 10.7C follow-up — CLS and favicon (approved at 9bf5c12)

Same a87e2a6 base. HomePage supplies a compact loading fallback to each PaginatedProductGrid. Storefront CSS groups each pending section into its own placeholder and PublicLayout waits for settings before mounting the home footer. Subscriptions run in parallel, resolved sections appear independently, and the final grid and footer retain no reserved blank space. Original shifts came from a ~199 px banner collapse, latest section and footer moving into view. Initial subscription timing can vary on real networks.

Mobile preview comparison using the protocol below, five cold runs per case per build. Reconstructed the provisional build with temporary Vite inputs for the sparse baseline and reran all cases. Sparse has one latest card, no offers or banner. These medians supersede the earlier measurements for this change.

| Case      | CLS before → after | LCP ms      | Lab event ms | Resource entries |
| --------- | ------------------ | ----------- | ------------ | ---------------- |
| Empty     | 0.614 → 0          | 2360 → 2132 | 96 → 104     | 11 → 11          |
| Sparse    | 0.521 → 0          | 2020 → 2128 | 88 → 80      | 12 → 12          |
| Populated | 0.010 → 0          | 2660 → 2540 | 104 → 120    | 24 → 24          |

All 15 final CLS samples ≤0.055. Populated LCP missed 2.5 s by 40 ms, varying from 1.884 to 2.648 s. Some individual event durations exceeded 200 ms. Five initial scripts, 582,719 → 583,127 bytes raw and 185,298 → 185,379 summed gzip in this comparison. Earlier provisional gzip was 185,296. Retains most of the savings from 212,845. No field INP claim.

Original public/images/shopping-cart.png retained (512×512, 15,111 bytes). index.html links only the derived transparent 64×64 PNG (2,117 bytes) at /images/favicon.png. Edge development 52/52 and preview favicon 1/1 passed. Opened both themes of the actual local preview in Edge with browser-only empty catalog responses because local Convex was offline. Owner subsequently accepted all seven visual checks. Launch gates remain open.

### 10.7C Mobile performance (earlier provisional measurements, base a87e2a6)

10.7B approved and checkpointed locally as `fix: resolve dashboard regression and preview integration`. No 10.7C commit. Final readiness and all 10.7A launch gates remain open. Stop for owner review.

Five alternating cold Edge preview loads per catalog per build, 390×844 dark, DPR 2, touch, 4× CPU slowdown, 80 ms latency and 10 Mbps down. Same intercepted Convex responses, six categories, either no products/banner or two 20-card sections and priority banner with local 196,992-byte PNG responses. Resource Timing entries before interaction exclude document and socket, include browser-added resources. Lab latency is peak Event Timing duration around the Favorites click, not field INP. Local assets, simulated data, variable host load and no real CDN. Compare these medians to each other, not directly to the earlier three-run 5.18 s / 440 ms sample.

| Catalog   | LCP ms      | CLS           | Lab ms    | Resource requests |
| --------- | ----------- | ------------- | --------- | ----------------- |
| Populated | 3204 → 2140 | 0.043 → 0.055 | 224 → 176 | 27 → 24           |
| Empty     | 2616 → 2000 | 0.781 → 0.614 | 208 → 64  | 14 → 11           |

- Initial JS 7 → 5 files, 674,990 → 582,719 bytes (212,845 → 185,296 summed gzip). Traced product form validation to a discount import. Moved the unchanged rule to src/lib/discount.ts for cards, details, admin listing and editor. Admin validation stays lazy. Fixed both dashboard dd class attributes.
- Long frames included initial module execution, React updates and layout. Both logos competed with Cairo downloads. index.html preloads Arabic and Latin Cairo subsets. BrandLogo lazy loads the displayed WebP, keeping the existing artwork transforms. Light 1,419,853 → 43,482 bytes, dark 1,658,046 → 50,402. Originals verified byte-identical under assets/branding. Lossless WebP after premultiplied alpha Lanczos resizing to 336×224. Mean absolute channel difference under 0.8/255 at widths 96 and 288 in offline comparisons. Owner to compare transparency, fine lettering, sharpness and theme switching across header, footer, login and admin on high-DPI devices.
- Public layout and category navigation reserve the second mobile row while loading. Before the follow-up, empty CLS exceeded 0.1 when banner and grid skeletons collapse, moving headings and footer. Avoided persistent blank space or suppressing content. Populated LCP reached 2812 ms and event duration 312 ms in individual runs. Banner discovery still depends on settings and rendering. Favorites navigation includes event handling, presentation delay and lazy route loading. No production guarantee.

### 10.7B Regression fixes (approved at a87e2a6)

Reproduced each failure independently in Edge. The development layout index requested protected metrics without a Convex provider. src/app/admin-routes.tsx now uses the same static section preview as its siblings only in layout preview mode. The category fixture rejected the initial dashboard query before navigation. tests/fixtures/admin-category-router.tsx now serves zero product counts and refreshes category visibility after saves. No auth, counter, production dashboard, timeout or assertion changes.

Targeted Edge tests passed 7/7 including both failures. React warned about the unrelated tabular-nums attribute. See TASKS for commands. No full rerun or completion commit. Final readiness and all launch gates remain open.

### 10.7A Final production readiness assessment (approved baseline only)

- Edge development 146/148 passed, zero skips on a disposable backend with six synthetic categories. Two dashboard-dependent tests failed. tests/admin-category-refresh.spec.ts:3 provides categories but no dashboardMetrics response and times out before category navigation. tests/frontend-foundation.spec.ts:45 disables the backend and gets the metrics error instead of the overview H1. Resolved in targeted 10.7B checks above. Neither result proves an authenticated production failure.
- Preview 28 passed, 120 skipped after build completed. An earlier concurrent rebuild produced one 404 at 1440 dark. Skips require Vite interception, source imports or development routes (89 storefront fixtures, 25 admin fixtures, three owner journeys, one public category visibility, one compression and one protected layout). Preview covers anonymous access, direct routes and refresh including categories, search, offers, favorites and missing records. Development fixtures exercise populated storefront, settings, admin forms/gallery, pagination, WhatsApp and sharing. RTL, themes, 320–1440 px, keyboard/skip links and Latin digits are sampled checks, not WCAG certification. Synthetic product preview checked title, description, one H1 and HTTPS Amazon/Jumia links with noreferrer across reload. External handoff and crawler indexing unverified.
- Edge preview home medians of three cold contexts each, synthetic socket responses and 196,992-byte local PNGs. Desktop 1440×900 light vs 390×844 dark touch DPR2, 4× CPU slowdown and 80 ms / 10 Mbps mobile emulation. LCP 544 / 5176 ms (mobile range 3068–5920), CLS 0.084 / 0.043, longest task 76 / 821 ms, first input delay 6.4 / 29.4 ms, peak event duration around Favorites click 32 / 440 ms. Mobile performance needs review. Concurrent test load, intercepted images and local delivery limit comparability. No field INP or real CDN measurement.
- Seven initial JS files total 674,958 bytes or 212,842 summed gzip. One priority banner and 40 lazy cards, 26 / 13 images loaded before scroll. Both logo variants fetched (3,077,899 bytes combined).
- 10.5B model including 10% subscription reruns, maintenance and 100 stock edits gives 27,760 / 275,260 / 2,750,260 monthly calls and 0.168 / 1.612 / 16.054 GB database I/O for 10k / 100k / 1M views. Medium exceeds [Free](https://www.convex.dev/pricing) 1 GB I/O, high also exceeds 1M calls. Excludes legacy deletion scans (~79 calls per deletion at 5k). Monitor 0.5 GB DB, 1 GB egress and [Cloudinary](https://cloudinary.com/pricing) 25 pooled credits. Recheck terms and usage before launch with billing disabled.
- Owner gates remain real Cloudinary signing, replay/late upload, ownership, replacement and safe deletion checks plus paired original recovery, independent off-device encrypted restore with separate key access, timed 5k/15k recovery drill, real Google allowlist, session revocation and production login, and native mobile HTTPS share URL, cancellation and denials. RPO ≤24 h and RTO ≤4 h accepted as targets only. Verify production server secrets, auth callbacks, HTTPS origin, owner/time index and Cloudflare Pages build (npm run build, dist, SPA fallback) before release.

### 10.6C Backup & Recovery Verification (approved locally at 5591117)

Base `3901354`, testing-optimization. Added tests/recovery/{archive,export-local,verify-local}.ps1 and tests/recovery/{run.mjs,driver.mjs,probe.js}. Updated docs/{RECOVERY,HANDOFF,TASKS}.md. [Operator instructions, measurements, rollback and proposed objectives](RECOVERY.md). Read-only logical export of 75 local rows, cut `20261216T171747Z`. Both encrypted copies reverified outside Git. Real CLI export/import and separate logical ZIP import passed using only synthetic records and 26 local originals. Native import 3.207 s, verified recovery 5.942 s. The first harness attempt encountered empty CLI output and a retained Windows executor. Fixed empty-output handling and isolated executor cleanup. Final run passed and left no drill directories.

Production launch remains blocked on paired Cloudinary recovery, independently recoverable offline copies, owner acceptance and prior production security checks. No real-data restore, existing application writes, provider operations, cloud deployment, billing changes or push.

### 10.6B Security hardening (approved at `3901354`)

Base `b5c278f`, testing-optimization. Backend changes in convex/{catalogDomain,categories,categoryMedia,media,mediaNode,mediaVerification,schema,settings}.ts and generated API declarations. Tests in tests/domain/{media,settings,security-hardening}.test.ts. Updated docs/{DATABASE,HANDOFF,MEDIA,RECOVERY,TASKS}.md. Category media now binds verified assets transactionally and preserves shared references. Restricted generic reservations and raw banner changes. Added one owner/time index for issuance limits. Finalization and deletion fail closed on replay, expiry or uncertain identity. No UI changes.

Targeted security and integrity tests passed 125/125, lint and production build including typecheck passed. See [media controls](MEDIA.md#106b-security-controls) for cleanup cost and signature limitations and [recovery gates](RECOVERY.md) for outstanding checks. Provider calls mocked, Auth component sessions synthetic. No deployment command, live data mutation, real provider operation, upgrade, paid service, full regression or push. Local API declarations refreshed automatically.

10.6B checkpoint preserved. Subsequent evidence is recorded above.

### 10.6A Security audit and backup planning (approved at `b5c278f`)

Reviewed at `18b32b2` on testing-optimization. Only docs/{RECOVERY,HANDOFF,TASKS}.md changed. [Findings, provider limits, paired capture and isolated acceptance plan](RECOVERY.md). Launch blocked on category image provenance/reference integrity and verified paired recovery. Also validate production authentication, session revocation and safe handling of outstanding media work. No confirmed credential exposure in scoped scan. npm audit returned zero advisories. Targeted synthetic tests passed 87/87.

Audit checkpoint only. No fixes, live checks, backup, restore, Cloudinary operations, configuration or billing changes, upgrades, deployment or push. No subsequent phase authorized. Preserve remaining Phase 10 gates.

### 10.3A image optimization assessment

- Scope: read-only assessment on `testing-optimization` at base checkpoint `c6cdc8e`, local deployment `local:local-rich_time-richtime`, 2026-12-16. No implementation, uploads, transformation requests, live mutations, new accounts, configuration or billing changes, new dependencies, full regression, push or deployment. This is an assessment gate only; 10.3B/10.4 are not approved.
- Official Cloudinary facts rechecked 2026-12-16 from current official documentation (billing/plans, pricing, credits FAQ, transformation counts, responsive images, invalidation/caching, advanced URL delivery, access control, media optimization):
  - Free includes 25 pooled monthly credits: 1 credit = 1 GB managed storage (current snapshot), 1 GB image bandwidth (rolling 30-day window), or 1,000 transformations (rolling 30-day window). Provider states GB; planning tables below use binary GiB consistently with `docs/MEDIA.md` (slightly conservative).
  - Every uploaded image is metered as one transformation even with no incoming transformation; re-upload/overwrite counts again. All 15,000 uploads inside one rolling 30-day window = 15 transformation credits. Incoming/eager transformations count when generated; chained transformations producing one output count once.
  - A delivery transformation counts on first generation of each derived asset. Repeated cached requests to the identical URL do not re-count while the derivative remains cached. Different URL strings, parameter order or extensions create separate derived assets and each counts.
  - `f_auto`, `dpr_auto` and `w_auto` can each generate multiple derived assets per URL and every generated asset counts. `fl_original` can bypass default optimization. Cached derivatives and applicable provider backup/revision copies count toward snapshot storage. Exact account limits remain in the Cloudinary Console and were not queried here.
- Current implementation audit:
  - `src/lib/image-upload.ts`: browser re-encode accepts JPEG/PNG/WebP up to 15 MiB, rejects decoded dimensions >4096, normalizes EXIF orientation, strips metadata, limits longest side to 1,600 px, tries WebP/JPEG/PNG (or PNG/WebP for transparency) at quality 0.86 and picks the smallest candidate ≤500 KiB. `IMAGE_PREFERRED_OUTPUT_BYTES` (250 KiB) is unused; candidates >500 KiB are discarded before the `blob.size > IMAGE_MAX_OUTPUT_BYTES` shrink branch, making that branch unreachable and causing rejection instead of staged shrinking when every candidate exceeds 500 KiB. Server-side `verifyCloudinaryAsset` remains authoritative for resource type, public ID, folder, asset ID, version, allowed format, bytes ≤500 KiB, dimensions ≤4096, cloud and secure URL/path; upload authorization uses overwrite=false and no eager/incoming transformation. Re-uploads consume another transformation credit. Real catalog averages are unknown (local database has no catalog); existing synthetic Edge figures (mean 45.9 KiB, median 15.7 KiB) are non-representative.
  - Delivery/URLs: only stored original `secureUrl` values are served. `isValidatedCloudinaryDeliveryUrl` rejects any transformation-looking path segment, query/hash, non-HTTPS/non-`res.cloudinary.com` host, port, userinfo, double-slash/backslash/dot/encoded traversal, wrong base path/version and disallowed extension. No delivery transformations or derivative URLs are generated. App adds no custom cache headers or preconnect; stable URLs rely on browser/provider caching. Local DB currently has 14 `mediaAssets` and no products; Cloudinary usage was not queried.
  - Loading/LCP: `ProductImage` renders an aspect-ratio box, skeleton, invalid/error fallback, `decoding="async"`, `loading="lazy"` + `fetchPriority="auto"` by default, or `eager` + `high` when `priority`. Details main gallery image is priority (correct LCP candidate) with lazy thumbnails and lazy related cards. Home marks the banner priority plus `priorityCount={4}` in each of two grids (up to 9 eager/high images on home), which can compete with the banner LCP; offers uses `priorityCount={4}`; category/search pass none (first card may be LCP); favorites marks first 2; admin previews are lazy. Cards/gallery/home pass `sizes` but no `srcset`, so `sizes` has no effect and browsers fetch the single full-resolution original. Current storefront call sites do not pass `width`/`height`, so stored intrinsic metadata is unused in markup; layout stability relies on CSS aspect-ratio containers. Priority should be restricted in implementation to true above-fold LCP candidates (banner only when present on home; page's first LCP card otherwise; main detail image) and documented per route.
- 15,000-image storage model (assumptions, not provider measurements; derivative cache estimated at +25% of original storage per small fixed derivative):

  | Avg optimized original | 15,000 originals | +1 small derivative | +3 derivatives |
  | ---------------------: | ---------------: | ------------------: | -------------: |
  |                100 KiB |         1.43 GiB |            1.79 GiB |       2.50 GiB |
  |                150 KiB |         2.15 GiB |            2.68 GiB |       3.76 GiB |
  |                250 KiB |         3.58 GiB |            4.47 GiB |       6.26 GiB |
  |                500 KiB |         7.15 GiB |            8.94 GiB |      12.52 GiB |

- Transformation credits for 15,000 images in one rolling 30-day window: uploads = 15; one fixed derivative first-generated for all images = up to +15 (30 including uploads); three fixed derivatives = up to +45 (60 including uploads). Any `f_auto`/`dpr_auto`/`w_auto` or duplicate URL/parameter-order/extension variants can create extra derived assets beyond these counts. Thus all 15,000 uploads plus all 15,000 first-generation derivatives cannot fit in the 25-credit pool in the same 30-day window (30 transformation credits before storage and bandwidth). On-demand generation only charges for viewed images; staggering uploads/generation across windows lowers the rolling peak. After initial generation, existing cached derivatives do not re-charge transformation credits while cached, but storage is a continuing snapshot and bandwidth recurs.
- Bandwidth model using the existing `docs/MEDIA.md` product-view scenarios (12,500 / 250,000 / 1,500,000 / 6,400,000 image requests/month):

  | Scenario (requests/month) | 30 KiB/request | 54 KiB/request | 150 KiB/request | 250 KiB/request |
  | ------------------------: | -------------: | -------------: | --------------: | --------------: |
  |             Small: 12,500 |       0.36 GiB |       0.64 GiB |        1.79 GiB |        2.98 GiB |
  |          Typical: 250,000 |       7.15 GiB |      12.87 GiB |       35.76 GiB |       59.60 GiB |
  |         Growth: 1,500,000 |      42.92 GiB |      77.25 GiB |      214.58 GiB |      357.63 GiB |
  |          Worst: 6,400,000 |     183.11 GiB |     329.59 GiB |      915.53 GiB |     1525.88 GiB |

  These request volumes are product-detail-only scenarios and exclude home banner and listing/card impressions. Example: 100,000 visits × 15 image requests/visit (a possible listing/banner mix, not analytics) = 1,500,000 requests = 42.92 GiB at 30 KiB/request or 214.58 GiB at 150 KiB/request before storage. Browser cache, lazy loading and CDN caching can reduce actual delivered bytes; real image requests and bytes are unmeasured. Budget envelope after 2.68 GiB storage (150 KiB originals + one derivative): at most 22.32 GiB remains for all bandwidth with no other usage, about 780,000 requests/month at 30 KiB, 433,000 at 54 KiB or 156,000 at 150 KiB; at 4.47 GiB storage (250 KiB originals + derivative) about 718,000 / 399,000 / 144,000 respectively. Other team usage reduces these limits further.

- Options compared:
  - Originals-only (current delivery): zero delivery transformation credits and lowest complexity/security surface. With 150 KiB originals, initial 30-day load is 15 upload + 2.15 storage = 17.15 credits before bandwidth (small scenario total 18.94, within 25; typical 35.76 GiB bandwidth drives initial/steady totals to ~52.91/37.91, over 25). With 250 KiB originals, small initial is 3.58 + 15 + 2.98 = 21.56 (within 25), typical ~78.18/63.18 (over). Only zero-credit loading/compression/caching fixes are available without derivatives; insufficient alone for heavier traffic and full-resolution card downloads waste bytes.
  - One fixed on-demand card/thumbnail derivative (single exact URL/format, e.g. ~320 px): storage rises to an estimated 2.68/4.47 GiB at 150/250 KiB originals; first-generation adds up to 15 transformation credits for all 15,000 viewed; steady state adds no recurring transformation for cached derivatives. A detail view with 1 main original + 4 thumbnails at 30 KiB = 270 KiB vs 750 KiB at 150 KiB originals (−64%), or 370 KiB vs 1,250 KiB at 250 KiB (−70%); listing cards drop from 150–250 KiB to ~30 KiB. Modeled typical product-view bandwidth falls from 35.76 to 12.87 GiB at 150 KiB originals; steady storage + bandwidth = 15.55 credits within 25 only for that product-only workload, while the initial all-in-one-window upload-plus-generation case is already ≥30 transformation credits. Listing/banner traffic can still exceed the pool; measure full-site bytes first.
  - Three+ fixed variants, eager upload derivatives, `f_auto`/`dpr_auto`/`w_auto`, or client-uploaded thumbnails: three fixed variants = up to 60 transformation credits including uploads before storage/bandwidth, ~3.76–6.26 GiB storage at 150–250 KiB originals, and auto/DPR can multiply derived assets unpredictably. Client-uploaded thumbnails still count as extra upload transformations and duplicate storage/lifecycle. Eager generation pays for unviewed assets. Not recommended under free-tier limits.
- Recommended lowest-cost practical strategy: keep originals-only delivery for now and implement zero-credit optimizations first in a separately approved 10.3B:
  1. Harden browser compression (enforce a normal-photo target around 100–150 KiB with owner-reviewed quality; make >500 KiB staged downscale/quality fallback reachable, or document rejection explicitly; keep ≤500 KiB hard cap, 1,600 px long edge unless owner approves otherwise, transparency/orientation/metadata rules and server verification). Avoid replacement re-uploads and duplicate stored assets; retain lifecycle cleanup.
  2. Fix loading/LCP policy: one primary priority image on home banner when present; first visible card priority (maximum 1–2) on listing/category/search/offers/favorites where it is the LCP candidate; main product image priority; all below-fold/thumbnail/related/admin images lazy. Keep async decode and fallbacks. Pass stored intrinsic width/height where available while preserving aspect-ratio boxes. Optional zero-credit preconnect to `res.cloudinary.com`; no `srcset` until an approved variant exists.
  3. Add exactly one fixed on-demand card/thumbnail variant only if measured full-site traffic/bytes or LCP card delivery shows originals-only will exceed the 70% credit target; never eager, never auto-format/DPR multipliers, never a multi-width matrix, no new dependencies/accounts/billing. Stage catalog uploads and first-time derivative generation across rolling 30-day windows.
- Secure URL validation for any proposed variant: keep original `secureUrl` (server-verified metadata/path) authoritative; never accept transformation strings, transformed URLs, query/hash or arbitrary public IDs from product/settings records or the browser. If one variant is later approved, derive its URL server-side from trusted cloud name, verified public ID/version and a fixed enum/allowlist of transformation segments; the validator must accept exactly one allowlisted transformation segment after `/image/upload/`, compare the remaining version/public-ID path against the validated original URL, preserve only jpg/jpeg/png/webp extensions, and continue rejecting non-HTTPS, non-`res.cloudinary.com`, port/userinfo, wrong cloud/namespace, other transformation syntax, encoded traversal/double slashes/backslashes, query/hash and mismatched public IDs. Keep the original as fallback and add rejection tests before use.
- Measurable acceptance criteria for a future approved 10.3B implementation: Cloudinary projected/observed usage ≤70% of 25 credits (17.5) for the agreed traffic case with monitoring warnings at 70/80/90%; no unbounded derivative generation and no multi-variant/auto/DPR/eager transforms unless separately approved with numbers; initial 15,000 uploads/derivatives not concentrated in one 30-day window; representative-quality review (photo, texture, transparency, text, portrait) shows no visible quality/orientation/alpha regression with staged compression fallback working and outputs compliant with agreed target/cap; automated DOM checks confirm documented priority/eager count per route (no more than 1–2 primary images, home banner only when present), below-fold lazy, intrinsic dimensions where metadata exists, no image-induced layout shift at 360/1440 px in both themes; network checks confirm single URL per image, correct bytes/caching behavior, no extra transformation requests; security tests cover allowlist and all rejection cases; no changes to approved UI/business rules/admin/login, no new dependencies/paid plans/billing, and applicable typecheck/lint/format/domain/backend/build/accessibility checks pass. This assessment made no code or configuration changes; 10.3B requires explicit approval.

### 10.3B image optimization — implemented locally (committed at `a1130c2`, pending push/deploy)

Phase: zero-additional-credit image optimization on `testing-optimization`, committed at local checkpoint `a1130c2` (`perf: optimize image compression and loading priorities`). No push, deployment, Cloudinary upload/transformation, live mutation, new dependency, backend/schema/config change, or full regression was performed. 10.4 not started. Banner cleanup verification (10.2) and native mobile sharing verification remain as recorded; nothing here repeats them.

Changed files:

- `src/lib/image-upload.ts` — `IMAGE_PREFERRED_OUTPUT_BYTES` (250 KiB) now used: smallest encoded candidate ≤250 KiB preferred, else smallest candidate ≤500 KiB hard cap, else the previously unreachable staged downscale/re-encode fallback runs until compliant (1600 px long edge, 4096 px decoded cap, 15 MiB source cap, quality 0.86). WebP preference for opaque images and PNG for meaningful transparency preserved; all validation and server-side `verifyCloudinaryAsset` authority unchanged (`overwrite=false`, no eager/incoming transformation). Dead >500 KiB shrink branch removed; fallback is reachable.
- `src/components/media/product-image.tsx` — ineffective `sizes` attribute removed (no `srcset`); `width`/`height`, `priority`, `loading`/`fetchPriority`, `decoding="async"`, fallback and aspect-ratio box unchanged.
- `src/components/storefront/product-card.tsx`, `src/components/storefront/product-gallery.tsx` — `sizes` removed; detail main image stays priority, thumbnails stay lazy.
- `src/pages/home-page.tsx` — banner keeps priority (sole eager/high image on home); both listing grids reduced from `priorityCount={4}` to 0.
- `src/pages/placeholder-pages.tsx` — category first card `priorityCount={1}` (was 0); offers first card `priorityCount={1}` (was 4).
- `src/pages/search-page.tsx` — first card `priorityCount={1}` (was 0).
- `src/components/admin/use-product-gallery.ts`, `src/pages/admin-settings-page.tsx` — re-selecting an identical prepared file skips re-encoding and avoids a duplicate upload.
- `docs/MEDIA.md`, `docs/HANDOFF.md`, `docs/TASKS.md` — updated.

Verification:

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` passed.
- Targeted Vitest `tests/domain/media.test.ts` 19/19; full domain suite 159/159.
- Playwright `tests/image-compression.spec.ts` passed against the local Vite dev server (synthetic fixtures only): photograph 478,896 B → 130,826 B WebP (−72.7%); detailed texture 175,617 B → 67,211 B PNG (−61.8%); text 53,472 B → 14,270 B WebP (−73.2%); transparency 52,511 B → 16,084 B WebP (−69.4%); portrait 46,128 B → 6,688 B WebP (−85.5%). All outputs ≤250 KiB preferred target and ≤500 KiB hard cap.
- Playwright storefront-home 12/12 (banner `fetchpriority="high"` at 6 widths × 2 themes), storefront listings/catalog/favorites 33/33.

Measured results: all five fixtures comply with the 250 KiB soft target and 500 KiB hard cap; staged fallback reachable when all candidates exceed the cap. Synthetic fixtures are non-representative of the real catalog; no real catalog averages exist locally (local DB has 0 products).

Limitations: no push/deploy; local catalog has 0 products so real compression averages are unknown.

### 10.4 bundle optimization & code splitting — committed at `e7ece5a`

Phase: bundle optimization and code splitting on `testing-optimization`, base `a1130c2`. Removed the 500 kB main-chunk warning without raising `build.chunkSizeWarningLimit`. No push, deployment, new dependency, backend change, Cloudinary operation, live mutation, or billing activation. 10.5 not started.

Changed files:

- `src/app/app.tsx` — lazy-load `ProductDetailsPage`, `SearchPage`, `FavoritesPage` (non-initial routes) with `Suspense` fallbacks (`PageLoading`); `ProductDetailsPage` chunk 10.56 kB raw/3.78 gzip, `SearchPage` 1.77 kB/0.90, `FavoritesPage` 2.28 kB/1.18. Home page remains eager (no initial loading flash).
- `src/components/storefront/header-search-box.tsx` — new file extracted from `search-page.tsx` (`HeaderSearchBox` + `SearchForm`) so `SiteHeader` imports it directly and `search-page.tsx` can be lazy-loaded independently.
- `src/pages/search-page.tsx` — removed `HeaderSearchBox`/`SearchForm`; exports only `SearchPage` now.
- `vite.config.ts` — added `build.rollupOptions.output.manualChunks` extracting `vendor-react` (react/react-dom/scheduler/use-sync-external-store) from the main chunk.
- Admin routes (`src/app/app.tsx`, `src/app/admin-routes.tsx`) remain lazy-loaded; no admin code in initial storefront load.

Build comparison (production `vite build`):

| Metric                  | Before 10.4  | After 10.4 | Change |
| ----------------------- | ------------ | ---------- | ------ |
| Main chunk (raw)        | 687.82 kB ⚠️ | 148.59 kB  | −78%   |
| Main chunk (gzip)       | 215.68 kB ⚠️ | 49.75 kB   | −77%   |
| Total initial JS (raw)  | 687.82 kB    | ~674.94 kB | −2%    |
| Total initial JS (gzip) | 215.68 kB    | ~214.87 kB | −0.38% |
| 500 kB chunk warning    | Present      | Removed    | Fixed  |

Initial JS chunks after: `index-TA_o7UWU.js` 148.59 kB raw/49.75 gzip, `vendor-react-R4Ts_hjG.js` 218.22/68.14, `dist-Dzlip3A1.js` 198.45/63.40, `backend-provider-Bvhl_B0S.js` 18.70/6.20, `product-form-BLZRI9YD.js` 87.83/25.73, `validation-3EW6aLDs.js` 2.56/1.30, `rolldown-runtime-Dl_DZoUm.js` 0.59/0.35. Lazy route chunks: `search-page-DYdokhmT.js` 1.77/0.90, `favorites-page-DRKFX3S_.js` 2.28/1.18, `product-details-page-ZI-QUrpi.js` 10.56/3.78.

Verification:

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run build` passed — no 500 kB chunk warning.
- Domain Vitest 159/159.
- Playwright storefront-home 12/12, listings/catalog/favorites 33/33 (45/45 total) at 320/360/375/768/1024/1440px in both themes.
- Preserved auth, navigation, refresh, themes, RTL, SEO; no layout shifts or loading flashes on initial load.

Edge production preview (2026-12-16, local port 4173) passed home → favorites navigation, direct loads and reloads of favorites, search, a synthetic product URL, offers and anonymous /admin → /admin/login with Google control. Three lazy chunks absent on home loaded on demand. External HTTP blocked. No real OAuth session or populated product acceptance.

### 10.5A Convex assessment (approved checkpoint `59f5b89`)

Changed `tests/domain/convex-scalability.test.ts` and docs/{HANDOFF,TASKS}.md only. One isolated convex-test run using transaction limits and ctx.meta.getTransactionMetrics around nested handlers. Synthetic session for admin, 5,000 published rows across six categories (one inactive to exercise stale visibility), three unique image references each, no uploads. Short synthetic fields. Local handler wall time includes emulator overhead. JSON bytes exclude transport. Reads/writes are emulator transaction counters, not cloud billing or production latency.

Recovered first run retained for comparison only (ms/JSON B). Only product zero had a primary image, so these are not representative listing costs. Latest 24.7/262, offers 23.1/271, category 29.3/304, details 11.8/438, related 17.6/2, favorite 1.3/164, search 34.3/324, miss 19.1/126, next 24.4/262.

| Operation   | Docs read | Docs written | Read B | Written B | ms    | JSON B |
| ----------- | --------- | ------------ | ------ | --------- | ----- | ------ |
| categories  | 6         | 0            | 753    | 0         | 44.2  | 431    |
| latest      | 47        | 0            | 12528  | 0         | 161.0 | 3063   |
| next        | 47        | 0            | 12528  | 0         | 134.4 | 3240   |
| offers      | 47        | 0            | 12528  | 0         | 127.4 | 3235   |
| category    | 42        | 0            | 11853  | 0         | 124.3 | 3800   |
| hidden      | 2         | 0            | 213    | 0         | 2.6   | 45     |
| details     | 3         | 0            | 866    | 0         | 7.0   | 438    |
| related     | 20        | 0            | 5438   | 0         | 64.7  | 700    |
| favorite    | 4         | 0            | 782    | 0         | 7.0   | 164    |
| product     | 47        | 0            | 12314  | 0         | 178.4 | 2816   |
| zzznomatch  | 1         | 0            | 78     | 0         | 8.7   | 126    |
| 4998        | 4         | 0            | 795    | 0         | 17.3  | 300    |
| favorites20 | 46        | 0            | 12393  | 0         | 118.3 | 3505   |
| admin       | 27        | 0            | 14694  | 0         | 10.5  | 7260   |
| begin       | 0         | 2            | 0      | 511       | 4.3   | 48     |
| step        | 73        | 1            | 44156  | 1073      | 9.2   | 116    |
| dashboard   | 14        | 0            | 2353   | 0         | 1.4   | 1140   |
| create      | 9         | 4            | 1626   | 1050      | 23.8  | 34     |
| edit        | 13        | 2            | 3071   | 621       | 22.4  | 123    |
| delete      | 12        | 4            | 2733   | 429       | 16.0  | 4      |
| stock       | 14        | 5            | 4754   | 1449      | 17.8  | 34     |
| dashboard   | 14        | 0            | 2353   | 0         | 0.8   | 1140   |
| verify      | 73        | 1            | 44149  | 1072      | 8.2   | 116    |

Counter rebuild reached ready in 79 steps of up to 64 products. First-step samples above include metadata. Dashboard matched 5,000 total/published, 2,500 sold out and 834 visible offers. Admin draft create/edit/delete used no media. The protected image-bearing edit correctly rejected missing asset records (PRODUCT_HAS_MEDIA), so stock was measured via internal catalog.saveProduct on an existing published row. Sold out rose to 2,501 and full bounded counter verification returned verified. No live database writes or provider operations.

[Convex pricing](https://www.convex.dev/pricing) and [limits](https://docs.convex.dev/production/state/limits) checked 2026-12-16. Free hard caps include 1M monthly function calls, 1 GB database I/O, 1 GB egress, 20 action GB-hours, 3,000 search query-GBs, 0.5 GB each database and search storage, S16 (16 concurrent queries). Keep billing disabled.

Monthly scenario per ten uncached views: categories on each, three home (latest and offers), two category, two details with related, one offers, one matching search and one favorites20. 25 calls, 156247 read B and 42636 JSON B per ten. Low/medium/high at 10k/100k/1M views yield 25k/250k/2.5M calls, 0.156/1.562/15.625 GB read and 0.043/0.426/4.264 GB response proxy (decimal). Excludes settings, other shell calls, writes, admin, indexes, caching, reactive reruns and wire overhead. Storage and search billing require hosted telemetry.

Measured pressure comes from two home lists (94 reads, 25,056 B) and per-card grant checks. Hidden rows consume slots (latest 16 then 17 distinct visible cards, offers 17, category 20, search 16, related 4). Search 4998 returned one and zzznomatch zero. I/O crosses Free first in this model. Profile smaller initial grids and deferred second-list subscriptions, reuse category subscriptions, measure invalidations and assess filtering hidden rows earlier while preserving grant and visibility checks. Keep maintenance paged.

### 10.5B Targeted Convex resource optimization (approved at `18b32b2`)

Base `59f5b89` on `testing-optimization`. Changed `convex/cardReader.ts`, `convex/products.ts`, `tests/domain/public.test.ts` and docs/{HANDOFF,TASKS}.md. Approved locally. No 10.6 implementation in that checkpoint, deployment, live writes, provider operations or schema changes. Existing security, backup/restore and remaining Phase 10 gates still apply.

- Compact listings/search check the live category before fetching the unique product permit. Hidden rows save one grant read each (204 B here). A category change still invalidates the query. Visible cards still require a unique, digest-bound grant. All-visible pages gain nothing from reordering. Invalid grants may now incur a category lookup before denial.
- Related streams the same ordered index, stopping at four authorized cards or eight candidates including self and invalid rows. Earlier candidates remain reactive. Later rows cannot affect a full result until the prefix changes. Pagination, generation cursors, details and counters unchanged.
- Existing page summaries are used directly. Category reads already deduplicate within the query. Favorites20 requires state + 20 unique grants + 20 bound summaries + five categories. Kept this path, avoiding extra reads for missing grants, stale caching, new projections or writes. No grant shortcut or duplicate-permit bypass.

Same isolated 10.5A benchmark, fresh before and after using Vitest threads. Single values unchanged. Local time varies even for unchanged queries. No production latency claim. JSON response lengths identical. Latest pages 16/17, offers 17, category 20, matching search 16, related 4. First 64-product maintenance steps shown.

| Operation             | Reads   | Writes | Read B        | Written B | JSON B | Local ms      |
| --------------------- | ------- | ------ | ------------- | --------- | ------ | ------------- |
| categories            | 6       | 0      | 753           | 0         | 431    | 125.5 → 88.9  |
| latest                | 47 → 43 | 0      | 12528 → 11712 | 0         | 3063   | 421.2 → 265.9 |
| next                  | 47 → 44 | 0      | 12528 → 11916 | 0         | 3240   | 307.4 → 274.6 |
| offers                | 47 → 44 | 0      | 12528 → 11916 | 0         | 3235   | 294.1 → 256.2 |
| category              | 42      | 0      | 11853         | 0         | 3800   | 257.4 → 252.7 |
| hidden                | 2       | 0      | 213           | 0         | 45     | 2.6 → 1.8     |
| details               | 3       | 0      | 866           | 0         | 438    | 10.7 → 12.2   |
| related               | 20 → 12 | 0      | 5438 → 3110   | 0         | 700    | 109.9 → 86.5  |
| favorite              | 4       | 0      | 782           | 0         | 164    | 12.5 → 18.0   |
| search                | 47 → 43 | 0      | 12314 → 11498 | 0         | 2816   | 234.6 → 252.9 |
| zzznomatch            | 1       | 0      | 78            | 0         | 126    | 19.7 → 14.7   |
| 4998                  | 4       | 0      | 795           | 0         | 300    | 32.8 → 33.8   |
| favorites20           | 46      | 0      | 12393         | 0         | 3505   | 275.9 → 279.0 |
| admin                 | 27      | 0      | 14694         | 0         | 7260   | 22.4 → 14.1   |
| begin                 | 0       | 2      | 0             | 511       | 48     | 9.5 → 8.6     |
| step                  | 73      | 1      | 44156         | 1073      | 116    | 18.1 → 18.8   |
| dashboard             | 14      | 0      | 2353          | 0         | 1140   | 1.6 → 1.5     |
| create                | 9       | 4      | 1626          | 1050      | 34     | 39.0 → 41.5   |
| edit                  | 13      | 2      | 3071          | 621       | 123    | 28.7 → 26.0   |
| delete                | 12      | 4      | 2733          | 429       | 4      | 23.1 → 25.1   |
| stock                 | 14      | 5      | 4754          | 1449      | 34     | 24.4 → 28.6   |
| dashboard after stock | 14      | 0      | 2353          | 0         | 1140   | 1.1 → 1.3     |
| verify                | 73      | 1      | 44149         | 1072      | 116    | 14.2 → 15.2   |

Same ten-view mix as 10.5A yields 156,247 → 145,879 read B (−6.64%), 25 calls and 42,636 JSON B. Monthly sensitivity assumes 10% additional subscription executions at the same mix, no cache savings, 100 internal stock edits and one rebuild plus one verification (79 steps each plus two starts, 260 extra calls overall). Approximate fixed I/O 7.77 MB using first-step costs, rebuild start and stock samples. Final step variation and verify start bytes omitted. This models overhead, introduces no schedule and assumes no reduction in invalidation frequency. Public JSON assumes full replies on reruns. Real invalidations, billing, other shell/admin traffic and transport overhead remain unknown.

| Monthly views | Calls     | Estimated DB I/O GB before → after | Public JSON GB |
| ------------- | --------- | ---------------------------------- | -------------- |
| 10k           | 27,760    | 0.180 → 0.168                      | 0.047          |
| 100k          | 275,260   | 1.726 → 1.612                      | 0.469          |
| 1M            | 2,750,260 | 17.195 → 16.054                    | 4.690          |

Medium and high still exceed the 10.5A Free I/O allowance. `npm run build` (including typecheck), lint, format:check and targeted Vitest passed. See TASKS for commands.

### 10.2 banner cleanup verification

- `src/pages/placeholder-pages.tsx` — category first card `priorityCount={1}` (was 0); offers first card `priorityCount={1}` (was 4).
- `src/pages/search-page.tsx` — first card `priorityCount={1}` (was 0).
- `src/components/admin/use-product-gallery.ts`, `src/pages/admin-settings-page.tsx` — re-selecting an identical prepared file skips re-encoding and avoids a duplicate upload.
- `docs/MEDIA.md`, `docs/HANDOFF.md`, `docs/TASKS.md` — updated.

Verification:

- `npm run typecheck`, `npm run lint`, `npm run format:check` passed.
- Targeted Vitest `tests/domain/media.test.ts` 19/19; full domain suite 159/159.
- Playwright `tests/image-compression.spec.ts` passed against the local Vite dev server (synthetic fixtures only): photograph 478,896 B → 130,826 B WebP (−72.7%); detailed texture 175,617 B → 67,211 B PNG (−61.8%); text 53,472 B → 14,270 B WebP (−73.2%); transparency 52,511 B → 16,084 B WebP (−69.4%); portrait 46,128 B → 6,688 B WebP (−85.5%). All outputs ≤250 KiB preferred target and ≤500 KiB hard cap.
- Playwright storefront-home 12/12 (banner `fetchpriority="high"` at 6 widths × 2 themes), storefront listings/catalog/favorites 33/33.

Measured results: all five fixtures comply with the 250 KiB soft target and 500 KiB hard cap; staged fallback reachable when all candidates exceed the cap. Synthetic fixtures are non-representative of the real catalog; no real catalog averages exist locally (no products in the local DB).

Limitations: no commit was created (awaiting owner approval); no build or full regression run; no production deployment; local catalog has 0 products so real compression averages are unknown.

### 10.2 banner cleanup verification

- Scope: read-only verification on `testing-optimization` at checkpoint `7706c8e`, deployment `local:local-rich_time-richtime`, 2026-12-16 16:48:50 local (`1797432530672`). No uploads, transformations, manual deletions, forced cleanup, database mutations, configuration changes, billing activation, full regression, push or deployment.
- Grace periods confirmed expired: asset 1 eligible `2026-12-15 01:45:49` local (`1797291949013`), ~39.05 hours past due; asset 2 eligible `2026-12-15 02:20:31` local (`1797294031062`), ~38.47 hours past due.
- Asset 1 `richtime/dev/k17es4e1fbnspm5p4910r7zh5x8m0tg4`: local `mediaAssets` row `_id` `k17es4e1fbnspm5p4910r7zh5x8m0tg4`, type `banner`, purpose `upload`, status **`deleted`**, `referenceCount` **0**, `referenceType`/`referenceId` unset, `attemptCount` 1, `lastErrorCode` unset, updated `2026-12-16 15:33:20.997` local. Deletion request `k57cksmhd3109jhm1f1kmragcx8m61vm` status **`completed`**, retryCount 0, lastErrorCode unset, created `15:33:15.480`, completed `15:33:20.997`. References: products 0, categories 0, siteSettings 0, other assets 0. Exact Cloudinary Admin API lookup `GET /v1_1/{cloud}/resources/image/upload/richtime/dev/k17es4e1fbnspm5p4910r7zh5x8m0tg4` returned **HTTP 404** `Resource not found` with no resource returned.
- Asset 2 `richtime/dev/k17e1fhw34vw3s3szqv921rbh58m3qva`: local `mediaAssets` row `_id` `k17e1fhw34vw3s3szqv921rbh58m3qva`, type `banner`, purpose `upload`, status **`deleted`**, `referenceCount` **0**, `referenceType`/`referenceId` unset, `attemptCount` 1, `lastErrorCode` unset, updated `2026-12-16 15:33:21.028` local. Deletion request `k57b8vdkzhb20tsx9eftm4wfj18m6by1` status **`completed`**, retryCount 0, lastErrorCode unset, created `15:33:15.480`, completed `15:33:21.028`. References: products 0, categories 0, siteSettings 0, other assets 0. Exact Cloudinary Admin API lookup `GET /v1_1/{cloud}/resources/image/upload/richtime/dev/k17e1fhw34vw3s3szqv921rbh58m3qva` returned **HTTP 404** `Resource not found` with no resource returned.
- Global consistency checks: 14 `mediaAssets` rows, 0 `attached` assets, 0 dangling attached references; 11 `mediaDeletionRequests` rows all `completed`; `siteSettings` singleton `site` has `bannerAssetId` null and no banner public ID. Both assets verified deleted; verification passed 2/2 without fallback CDN checks or manual cleanup.

### 10.1 implementation and verification

- Metrics: Total = every product including drafts; Published = every administratively published product including hidden categories; Out of stock = published products with zero stock; Active offers = published offers in visible categories including out-of-stock. Category summaries store total and published counts for every category with its visibility status. Category visibility requires `isActive`, no `syncCursor` checkpoint and a non-reserved slug, matching `isVisibleCategory` in `convex/catalogVisibility.ts`.
- Added `catalogStats`, `categoryStats` and single-flight `catalogStatsTask` tables in `convex/schema.ts`. Transactional counter deltas are applied from the existing write funnels in `convex/catalogDomain.ts` for product create/update/publish/unpublish/delete, category create/update/visibility checkpoint/delete, stock, offer and maintenance writes. Counts are never stored on category or product rows.
- Fail-safe freshness: fresh empty databases initialize ready zero counters; missing counters with existing products mark the dashboard `stale` instead of auto-migrating; writes while `stale` skip deltas and writes while `rebuilding` bump the revision to force a restart. Non-negative deltas guard against drift. On an empty catalog whose categories pre-date 10.1, the first approved write now seeds `categoryStats` for every bounded existing category; orphan `categoryStats` rows without a singleton fail closed as stale. This legacy-empty initialization case is covered by a regression test.
- Bounded resumable maintenance lives as explicit internal mutations in `convex/catalogMaintenance.ts`: `rebuildStatsBegin`, `rebuildStatsStep`, `verifyStatsBegin` and `verifyStatsStep`. Default page is 64 products (max 128 for focused tests), categories are capped at 100. Rebuild recomputes from products, restarts on concurrent revision changes and finalizes counters atomically. Verify reports `verified`, `mismatch` with reason codes, `inconclusive` on concurrent revision changes, or `missing`. No cron calls them.
- Added protected reactive query `api.products.dashboardMetrics` in `convex/products.ts` (`requireAdmin` server-side; session unauthenticated and non-admin rejected). In ready state it reads the singleton stats row, bounded categories (6 currently) and bounded category summaries (~14 document reads including the admin lookup), returning exact zero values and per-category visibility/pending labels; otherwise returns `{ status: "stale" }`. Reserved `offers` category is excluded from summaries.
- Updated `src/pages/admin-dashboard-page.tsx` preserving the approved RTL admin appearance and quick actions while removing placeholder metric copy. Shows exact Latin-digit counts including zero, accessible loading states, stale/error states, category summary visibility labels and an error boundary.
- Acceptance fixture fix: `tests/fixtures/admin-dashboard-router.tsx` previously rendered routes directly under `Outlet` without the app CSS, providers or admin shell, so owner acceptance saw unstyled HTML. It now mirrors the real app entry: imports `@/styles/globals.css` (including Cairo Variable via `@fontsource-variable/cairo`), wraps with `DirectionProvider` and `ThemeProvider`, and renders `AdminShell` around `adminSectionRoutes()` exactly like the protected admin layout. No production page/styles were changed.
- Owner-approved Latin digit formatting follow-up: added centralized explicit-`latn` formatters in `src/lib/numbers.ts` (`formatNumber`, `formatPercent`) and updated `src/lib/currency.ts` (`formatEgp`) to use `ar-EG-u-nu-latn` / `numberingSystem: "latn"`. Applied across dashboard and category counts, storefront/admin prices, discounts, stock quantities, storefront/admin gallery counters, upload progress, favorites aria labels and static UI copy numerals; mixed numeric values use `<bdi dir="ltr">` (EGP keeps Intl bidi marks). Preserved Arabic labels, EGP currency, Cairo, RTL, calculations, validation rules, stored data and backend contracts; Arabic digit input normalization remains intact. No redesign, backend change, live initialization/mutation, Cloudinary action, commit, push or deployment.
- Changed files: `convex/schema.ts`, `convex/catalogStats.ts` (new), `convex/catalogVisibility.ts` (new), `convex/catalogDomain.ts`, `convex/catalog.ts` (`visibleCategory` delegates to leaf helper), `convex/catalogMaintenance.ts`, `convex/products.ts`, `convex/_generated/api.d.ts` (module entries refreshed by Convex test generation), `src/pages/admin-dashboard-page.tsx`, `tests/domain/dashboard-metrics.test.ts` (new), `tests/fixtures/admin-dashboard-router.tsx` (new), `tests/admin-dashboard-metrics.spec.ts` (new), `docs/HANDOFF.md`, `docs/TASKS.md`.
- Verified locally (final integration checks on `testing-optimization`): `npm run typecheck`, `npm run lint`, `npm run format:check` passed. Targeted Vitest `tests/domain/{dashboard-metrics,catalog,category-management,maintenance}.test.ts` passed 59/59 (dashboard-metrics 7/7, covering counter integrity across lifecycle/stock/offers/category visibility/delete/maintenance, legacy pre-existing category initialization, auth failures, missing/stale states, rebuild restart on concurrent writes, verify pass/mismatch/inconclusive). Targeted Playwright `tests/admin-dashboard-metrics.spec.ts` passed 4/4 in Edge against the existing localhost Vite server via a temporary Playwright config (removed); fixtures use a mocked reactive Convex client and cover exact counts, isolated zero-count fixture, category visibility, loading/stale states, RTL/no horizontal overflow at 360px, and computed-style checks at 1280px for populated and zero-count fixtures in both themes (Cairo Variable loaded, `html` background, styled sidebar and metric card, 30px metric value, theme class/color-scheme). External headed Edge was reopened with four isolated tabs (populated light/dark and zero light/dark, all passing CSS/Cairo/layout/theme checks) for final owner visual acceptance; no backend traffic. No build or full regression was run.
- Actual document costs measured with convex-test transaction metrics on the current code (documents read/written, not estimated bytes): `dashboardMetrics` ready empty legacy catalog (6 categories, no stats) = 7 reads / 0 writes; ready populated catalog (1 product, 6 categories) = 14 reads / 0 writes. Representative mutation totals: first product write on legacy empty catalog = 14 reads / 13 writes (includes one-time stats/category init); product update = 15 reads / 6 writes; category visibility mutation = 6 reads / 1 write (plus its separate scheduled sync worker); `rebuildStatsBegin` = 14/8; one-product `rebuildStatsStep` finalize = 11/8; `verifyStatsBegin` = 1/1; `verifyStatsStep` finalize = 16 reads / 1 write. Dashboard reads stay below the 20-document target; dashboard itself writes zero documents.
- Pre-initialization read-only local backend inspection (`local:local-rich_time-richtime`, `http://127.0.0.1:3210`): 0 products, 6 active settled categories (`syncPending: false`), `catalogReadState` stage `compact`, `catalogStats` empty, `categoryStats` 0 rows, `catalogStatsTask` 0 rows, and all new maintenance/dashboard functions are present in function-spec. No live mutation, rebuild, reset or verification write was executed before owner approval.
- Owner-authorized local statistics initialization (2026-12-16, `testing-optimization` at `b3c8bc5`, `local:local-rich_time-richtime`): read-only checks confirmed 0 products and 6 active settled categories with empty stats/task tables. Bounded rebuild executed once: `rebuildStatsBegin` -> `running` (cursor null, processed 0), `rebuildStatsStep` -> `ready` (processed 0, categories 6; totals all 0). Bounded verify executed: `verifyStatsBegin` -> `running`, `verifyStatsStep` -> `verified` (processed 0). Post-check read-only query: `catalogStats` has one `ready` row revision 1 with totalProducts 0, publishedProducts 0, outOfStockProducts 0, activeOffers 0; `categoryStats` has 6 rows (gifts, mens-bags, perfumes, stationery, toys, womens-bags) each total 0, published 0, offers 0 and matching active settled categories; `catalogStatsTask` empty. Before/after content hashes identical for products (0), categories (6), siteSettings (1), mediaAssets (14), mediaDeletionRequests (11), productSummaries (0), publicationGrants (0) and users (1); no unrelated mutation, reset, Cloudinary operation, commit or push. Dashboard metrics query and protected auth flow were not mutated; actual admin dashboard opened in external Edge for owner confirmation.
- Owner-approval-only one-time initialization/rebuild/verification procedure (executed locally for zero-product deployment; never run rebuild and verify concurrently). For future restores or populated deployments, only run with explicit approval. On a zero-product deployment, explicit one-time initialization is the same bounded rebuild (there is no separate initialization mutation):
  1. Confirm target with read-only checks: deployment is local, and current inline read-only inspection still shows 0 products and empty `catalogStats`/`catalogStatsTask` (see previous bullet). Pause admin writes if convenient; backup is mandatory before production launch but optional for this local empty fixture at owner discretion.
  2. Run `npx --no-install convex run --deployment local catalogMaintenance:rebuildStatsBegin '{}'`, then `npx --no-install convex run --deployment local catalogMaintenance:rebuildStatsStep '{}'` until output `status` is `ready` (resumed/repeated calls are safe; repeat on `running`; stop on any error).
  3. Run `npx --no-install convex run --deployment local catalogMaintenance:verifyStatsBegin '{}'`, then `npx --no-install convex run --deployment local catalogMaintenance:verifyStatsStep '{}'` until terminal. `verified` is the only pass. `inconclusive` means a live change occurred; rerun from `verifyStatsBegin`. `mismatch` requires inspecting the returned reason; after restoring/correcting source data run a fresh rebuild then verify again. `missing` requires the rebuild sequence first.
  4. Open the authorized admin dashboard and confirm ready counts with no stale state. For a hosted/production deployment use the separately approved deployment target, backup and verification gates; never improvise `--prod` here.
- Formatting follow-up verification on `testing-optimization`: `npm run typecheck`, `npm run lint`, `npm run format:check` passed. Targeted Vitest `tests/domain/{formatting,product-form,settings,dashboard-metrics,catalog}.test.ts` passed 52/52. Targeted Playwright in Edge passed 36/36 (`admin-dashboard-metrics`, `admin-product-commerce`, `admin-product-form`, `storefront-details`, `storefront-listings`), 15/15 (`admin-product-gallery`, `admin-settings`, `admin-product-list`, `storefront-catalog`) and 1/1 (`frontend-foundation` formatter). External headed Edge reopened with eight isolated tabs in both themes: dashboard fixture, admin products fixture, storefront listing and product details; Cairo, styles, theme, Latin digits and absence of Arabic-Indic digits in displayed values verified, no backend traffic. Owner Latin digit formatting acceptance approved 5/5; no build/full regression.
- Remaining/unresolved: Phase 10.1 fully approved and Phase 10.2 banner cleanup verified complete (both assets deleted); phase 10.3+ requires separate approval. Local `catalogStats` is initialized and verified ready (revision 1, zeros; 6 zero category summaries; task table empty). Any restore or privileged row edits bypassing domain writers require verification then rebuild before trusting dashboard counts. Single-flight task rows mean rebuild and verify cannot run concurrently; after any restore run verify before allowing dashboard reliance, and rebuild if it reports mismatch or missing. Preserve manual database/Cloudinary backup and verified restoration before production launch, native mobile sharing verification and all deferred items.

## Previous checkpoint (09.5)

Phase 09.5 completed over 09.5G checkpoint 8d7ab6c (feat: redesign product details and image gallery) on additional-features. Final owner visual acceptance passed 8/8. Local completion checkpoint `feat: finalize professional storefront redesign and owner acceptance` created. No push or deployment. Phase 10 had not started at this checkpoint.

### 09.5H verification (final visual & functional acceptance)

All DESIGN_SYSTEM.md requirements audited and verified across all public pages in both themes at 320, 360, 375, 768, 1024, 1440px:

- Amazon-inspired desktop layout with gallery (1.2fr), product information (1fr), and sticky purchase-action card (17rem) from 1024px; two columns from 768px; mobile stacks.
- ProductGallery: square contained primary image capped min(70vw,20rem)/28rem, LTR n/n chip, 44px flanking chevrons, contained thumbnails 48/56/64px, aria-current ring, ArrowLeft/ArrowRight cycling.
- Price row uses detail-price token (26/32px) with tabular-nums, struck previous price when higher, one badge preferring positive discount («خصم») over generic «عرض».
- Purchase-action card groups Amazon (primary), Jumia (outline, primary when Amazon absent), WhatsApp (outline success) at positive or zero stock, favorite/share in 2-column grid from 375px (1 column at desktop width). Purchase links hidden at zero stock; all controls 44px targets.
- Colors/description in separated «تفاصيل المنتج» region; related products reuse ProductCard in 1/2/3/4-column grid.
- RTL, keyboard accessibility, reduced motion, WCAG 2.2 AA contrast (4.5:1 normal, 3:1 control), 44px touch targets verified.
- Neutral charcoal dark theme preserved; compact mobile navigation (stacked below 640px, 8px top padding); search focus-within outline; optional banner title; category headers without images.
- Admin dashboard and login compared against pre-redesign checkpoint a8f38e3 — zero changes confirmed (no admin/login redesign).
- Complete validation suite passed:
  - npm run typecheck: passed
  - npm run lint: passed
  - npm run format:check: passed
  - npm run build: passed (687.88 kB main chunk warning tracked for Phase 10)
  - npm run test:domain: 151/151 passed
  - npm run test:backend: 37/37 plus 2/2 browser smoke passed
  - npm run test:public-local: 37/37 passed
  - Playwright E2E: 144/144 passed (all storefront and admin specs at 6 widths × light/dark)
  - Production preview Playwright: 28 passed, 116 skipped (development-only fixtures intentionally skipped in preview)
- Final interactive owner acceptance passed 8/8 in external Edge with populated isolated fixtures (node tests/owner-review.mjs). Temporary acceptance session closed; permanent fixtures retained. Admin dashboard and login isolation confirmed vs a8f38e3.

No backend changes, live mutations, Cloudinary operations, new dependencies, configuration changes, push, or deployment. Pending items preserved: banner cleanup verification, native mobile sharing verification, Phase 10 optimization.

### 09.5G implementation (completed, checkpoint 8d7ab6c)

Recovered all interrupted work intact (ProductGallery, product-details-page, product-share, related-products, storefront-details spec, owner-review --details mode and the temporary .detail-local.mjs runner); only formatting of the temporary runner, documentation and owner-review verification were completed in this resume.

- Redesigned src/pages/product-details-page.tsx into the Amazon-inspired mobile-first layout: stacked gallery → info → action card below 768px, two columns from 768px, and a three-column 1.2fr/1fr/17rem layout from 1024px within 90rem. Added src/components/storefront/product-gallery.tsx with a contained square primary image (capped min(70vw,20rem)/28rem), an LTR "n / n" chip, 44px flanking chevrons, contained square thumbnails at 48/56/64px with aria-current ring and ArrowLeft/ArrowRight cycling. Improved price/discount/stock hierarchy with detail tokens, moved colors/description into a separated «تفاصيل المنتج» region and grouped Amazon/Jumia/WhatsApp/favorite/share in one consistent action card (purchase links hidden at zero stock, WhatsApp kept). Updated src/components/storefront/related-products.tsx to reuse the approved ProductCard grid with section tokens and a top-border separator, and src/components/storefront/product-share.tsx for full-width wrapping. No backend, query, admin or header changes.
- Added tests/storefront-details.spec.ts (12 tests: 320/360/375/768/1024/1440px × light/dark) covering layout order, three-column desktop geometry, RTL direction, contained images, 44px targets, gallery keyboard/click/status behavior, favorite toggle, link safety, no horizontal overflow, sold-out purchase hiding with visible WhatsApp, and 4 related cards. Updated tests/owner-review.mjs with --details mode (populated عود فاخر tab plus a sold-out toy tab and an alternate landscape second image).
- npm run typecheck and lint passed. format:check failed on the unformatted untracked .detail-local.mjs runner; fixed with prettier --write and re-verified clean. Targeted Edge passed 12/12 details, 24/24 favorites+sharing, 4/4 catalog, 6/6 owner-acceptance+primitives (46 distinct targeted checks) at 320/360/375/768/1024/1440px in both themes using the existing localhost Vite via .detail-local.mjs.
- Opened node tests/owner-review.mjs --details with isolated populated and sold-out product tabs in external Edge. Close all review tabs to exit. No live operations, build, full regression, commit, push or deployment. Keep banner cleanup, native mobile sharing and all Phase 10 items pending.

### 09.5F implementation (approved 10/10)

09.5F owner visual acceptance passed 10/10. Completion checkpoint 64e2435 (feat: redesign storefront product cards and listings) exists on additional-features.

- Updated src/components/storefront/{product-card,favorite-toggle,paginated-product-grid,product-listing}.tsx and src/pages/{favorites-page,placeholder-pages,search-page}.tsx. Shared compact listing header and equal-height grids, two columns from 320px and five from 1280px. One promotional badge, square contained media and separate 44px favorite control. Queries, pagination, category image data, detail layout and admin unchanged.
- Updated tests/fixtures/owner-acceptance.tsx, tests/owner-review.mjs, tests/storefront-{listings,catalog,home,primitives}.spec.ts and docs/{DESIGN_SYSTEM,HANDOFF,TASKS}.md. npm run typecheck and format:check passed. Lint passed after fixing the preview script browser global. Targeted isolated Edge passed 36/36 including six widths in both themes, long Arabic names, varied prices, missing images, stock states, keyboard navigation, search, pagination and favorites. Inspected 320/375/1440 screenshots.
- Opened node tests/owner-review.mjs --listings with a populated category and five isolated favorites. Close review tabs to exit. No live operations, build or full suite. Keep banner cleanup, native mobile sharing and all Phase 10 items pending. 09.5G requires separate approval.

### Approved 09.5E

09.5E and final owner adjustments approved. Added 8px mobile category top padding in src/styles/storefront.css and removed category header media from src/pages/placeholder-pages.tsx. Local Edge checks passed 10/10 and 6/6 respectively. Update previous height and image expectations during the authorized 09.5F listing work.

### Earlier 09.5E visual follow-up

09.5E visual follow-up after 6/8 owner checks, uncommitted over 9b1a907. Await owner review of the two changes. No authorization for 09.5F.

- src/pages/home-page.tsx now removes the visible title area for image-only settings while keeping the H1 accessible. Contained media can leave side margins at the height cap. src/styles/storefront.css compacts only the mobile category grid. Seven fixture links measured 119px total at 320px and 90px at 360/375/768px, down about 26–27%. Desktop unchanged.
- Updated tests/fixtures/owner-acceptance.tsx, tests/owner-review.mjs, tests/storefront-home.spec.ts, tests/storefront-settings.spec.ts and docs/{DESIGN_SYSTEM,HANDOFF,TASKS}.md. Added bottom clearance after Edge found Arabic text overflow. Final targeted Edge 37/37, npm run typecheck, lint and format:check passed. Reopened node tests/owner-review.mjs --home with isolated populated titled and image-only tabs. Banner cleanup, native mobile sharing and Phase 10 optimization remain pending.

### Initial 09.5E implementation

09.5E implemented locally over approved 09.5D checkpoint 9b1a907 on additional-features. Await owner visual acceptance. No completion commit.

- src/pages/home-page.tsx now stacks the banner on phones and uses a split layout from 640px. The full 16:9 image is contained, with no reserved media area for missing images. Updated heading scale, spacing and offers link. Both original queries retain 20-item pages. ProductCard, shared shell, admin and backend untouched.
- Updated tests/fixtures/{owner-acceptance,storefront-settings}.tsx, tests/owner-review.mjs, tests/storefront-settings.spec.ts, new tests/storefront-home.spec.ts and docs/{HANDOFF,TASKS}.md. npm run typecheck, lint and format:check passed. Targeted Edge passed 28/28 after using actual Tab navigation for focus-visible. Covered populated and optional banner states at 320/360/375/768/1024/1440px in both themes, loading and error handling, RTL, reduced motion preference, pagination and isolated admin preview. Inspected 375px dark and 1024px light screenshots.
- Opened node tests/owner-review.mjs --home against existing local Vite with synthetic images and data. Close all review tabs to exit. No live operations, build or full regression. Keep banner cleanup, native mobile sharing and Phase 10 optimizations pending. 09.5F requires separate approval.

### Approved 09.5D

09.5D approved 8/8 after the final four-column RTL category grid in src/styles/storefront.css. Targeted Edge passed 15/15, with equal cell measurements at 320/360/375/768px in both themes. Typecheck, lint and format check passed. Owner authorized 09.5E only.

### Earlier 09.5D fixes

09.5D visual fixes, still uncommitted over 7317767. Functional checks accepted. Owner visual acceptance pending. Changed src/styles/storefront.css, tests/frontend-foundation.spec.ts, tests/storefront-foundation.spec.ts and docs/{DESIGN_SYSTEM,HANDOFF,TASKS}.md only in this pass.

- Edge inspection showed a 2px input outline plus 3px ring shadow. Verified a single group outline, stable 48px height and 8px/12px padding. Restored neutral charcoal based on a8f38e3, warm dark links and focus, and wrapping category icons below 1024px. Desktop layout, light palette, semantic colors and admin code unchanged.
- npm run typecheck, lint and format:check passed. Targeted local Edge passed 22/22 after waiting for menu opening to settle before measuring 44px. Both themes at 320/360/375/768/1024/1440, keyboard, reduced motion, contrast pairs, overflow and isolated admin preview/disconnected login covered. Opened node tests/owner-review.mjs on existing localhost Vite for owner review. Close all review tabs to end the fixture.
- Await visual sign-off and separate 09.5E authorization. Banner cleanup, native sharing and Phase 10 work remain pending.

### Initial 09.5D implementation

09.5D on additional-features, uncommitted over approved local 09.5C checkpoint 7317767. Updated src/components/layout/{public-layout,site-header,category-navigation,theme-toggle,site-footer}.tsx, src/pages/search-page.tsx and src/styles/{storefront,globals}.css. Removed obsolete category grid rules. Navigation now precedes main. Search submits explicitly and restores q on history navigation. Only the storefront opts into larger theme menu targets. Footer uses reactive public contact and social settings.

- Updated tests/{frontend-foundation,storefront-search,storefront-settings,storefront-foundation}.spec.ts and docs/{HANDOFF,TASKS}.md. Typecheck and format check passed. Lint passed on rerun after temporary runner config removal raced ESLint. Targeted Edge via local Vite passed 22/22 and expanded footer/contrast 15/15 (31 distinct). Covered both themes at 320/375/768/1024/1440, RTL keyboard navigation, touch sizing, contrast pairs, overflow, reactive visibility/settings, URL history and admin isolation.
- Initial offline provider returned disconnected screens for category and login tests. Switched category checks to the local reactive fixture. Checked disconnected login and admin preview isolation separately. Connected login acceptance remains unverified this phase. No live operations, build or full suite.
- Await owner approval for 09.5E. Keep pending banner cleanup, native mobile sharing and Phase 10 optimization open.

### Previous 09.5C checkpoint

09.5C on additional-features, uncommitted over a8f38e3 (2026-12-14). Owner approved 09.5A and the revised Amazon-inspired 09.5B direction. Admin and login excluded.

- Added src/styles/storefront.css, scoped via src/components/layout/public-layout.tsx. Added neutral state hooks in src/components/shared/content-states.tsx. Updated docs/DESIGN_SYSTEM.md, docs/TASKS.md and this handoff. No page redesign.
- Added tests/fixtures/storefront-foundation.tsx and tests/storefront-foundation.spec.ts. Typecheck, lint and format check passed. Edge passed 4/4 at 320 and 1440 in both themes. After sandbox spawn denial and Vite lock, used the existing localhost server with a temporary Playwright config, then removed the config. Compared out-of-scope component styles before and after CSS loading. Full page visual acceptance and complete accessibility review remain for 09.5H. No build or full regression requested.
- Await owner approval before 09.5D. Preserve pending banner cleanup verification, real mobile sharing and Phase 10 optimization work.

### Previous Phase 09 checkpoint

Phase 09 through 09.4B completed on additional-features (2026-12-14). The owner approved all 12/12 manual checks. Local checkpoint `feat: finalize additional features and owner acceptance` follows 09.4A at 00f1db9.

- Expanded tests/fixtures/owner-acceptance.tsx and tests/owner-acceptance.spec.ts with a connected journey across 24 fragrance results, pagination, refresh, the 20-item limit, browser history, favorites, related cards and sharing. Updated tests/frontend-foundation.spec.ts after preview exposed its obsolete disabled-search expectation. No application, backend or project configuration changes.
- Audit confirmed submit-only search with 20-item pages, one nonempty favorites lookup up to 20 IDs and one related lookup after valid details (8 candidates, 4 results). Existing public readers enforce publication and category visibility. Cards, favorite toggles and sharing add no queries. Tests cover cross-tab updates, unavailable IDs, failures, keyboard controls, RTL and both themes.
- Typecheck, lint, formatting, build, 151 domain tests, 37 public-local checks and backend smoke (37 checks and 2 Edge tests) passed. Edge development passed 92/92. Full preview rerun passed 26 with 66 development-only skips. Additional isolated search-to-details checks passed at 320, 768 and 1440px in both themes. No live mutations or Cloudinary operations.
- Performance pair d4c14088-7071-41a4-b843-82c274558eea completed both isolated workloads. Windows EBUSY interrupted integrated cleanup before report export. Verified the saved result, launch hashes and all non-generated inputs, stopped only the orphan executor of the exited benchmark, removed its fixture and reconstructed the report envelope from the verified output. The unchanged comparator passed with --resume. Windows fixture cleanup remains a runner limitation.
- tests/owner-review.mjs ran external Edge with two isolated tabs. The fixture used an in-memory query client, browser-local favorites and intercepted image responses. It made no live data changes. Both sessions were already closed at finalization. Removed temporary run logs and Playwright output, retaining reusable fixtures and benchmark evidence.
- Verified actual clipboard contents against the canonical URL with native sharing disabled in the probe tab. Native success, cancellation and permission failures used mocks. Verify the real mobile share sheet in Phase 10 or on HTTPS staging.
- Banner cleanup verification remains pending. Phase 09.5 Professional UI/UX Redesign requires separate scope approval. Phase 10 retains bundle optimization and launch gates.

### Phase 09.4A (00f1db9)

- src/pages/product-details-page.tsx and src/components/storefront/product-share.tsx share the current origin and canonical product path separately from WhatsApp. Cancellation leaves the clipboard untouched. Failed or unsupported sharing falls back to copying, then a selectable link with Arabic feedback.
- Typecheck, lint, format check and 7/7 focused Edge tests passed in tests/storefront-sharing.spec.ts. Browser APIs were mocked. Actual device share sheets and permissions remain unverified. No live operations.

### Phase 09.3 (a6bef1a)

- src/pages/product-details-page.tsx mounts src/components/storefront/related-products.tsx only for resolved public products. A product-keyed boundary isolates loading and errors. The existing products.listRelated query enforces category visibility, publication, exclusion and the four-card bound.
- Added focused coverage in tests/storefront-favorites.spec.ts and tests/fixtures/storefront-favorites.tsx. Updated owner-acceptance.tsx, storefront-catalog.tsx and storefront-search.tsx fixtures with empty related results.
- Typecheck, lint, format check, two selected public domain tests and five isolated Edge tests passed. No live checks.

### Phase 09.2B (80eab11) after 09.2A (fd64bf2)

- src/app/app.tsx routes /favorites to src/pages/favorites-page.tsx. Shared favorites and ProductCard use one products.getByIds subscription for 1–20 saved IDs when the backend is available. Missing results retain their positions until explicit removal. The public response does not distinguish deletion, unpublished products or hidden categories.
- Extended tests/fixtures/storefront-favorites.tsx and tests/storefront-favorites.spec.ts. Typecheck, lint, format check, 10 favorites unit tests and 12 isolated Edge tests passed. No live backend checks.

### Phase 09.2A

- Recovered src/lib/favorites.ts, storefront favorite-toggle.tsx, favorites-status.tsx and product-card.tsx, layout/public-layout.tsx, pages/product-details-page.tsx and tests/domain/favorites.test.ts, tests/fixtures/storefront-favorites.tsx and tests/storefront-favorites.spec.ts. Improved announcements, cleared stale limit feedback on sync and verified keyboard controls and real tab updates. No new queries. Blocked storage limits persistence to the current page session.
- Typecheck, lint, format check and build passed. Favorites Vitest passed 10/10 and isolated Edge passed 6/6 using the existing localhost Vite server. Bundle size warning remains for Phase 10.

## Previous checkpoints

Phase 08.1 (storefront primitives and helpers) is at checkpoint `ac16b7e`; Phase 08.2 (banner and public website settings) is at local checkpoint `7549337`; Phase 08.3 (storefront catalog pages) is at local checkpoint `ee114a6`; Phase 08.4 (product details) is at local checkpoint `0f1126d`. Phase 08.5 verification is implemented locally after `0f1126d`; no completion commit was created.

- Reusable primitives & helpers:
  - `src/components/media/product-image.tsx`: supports optional `aspectRatio` and `fit` (`"contain" | "cover"`) without inventing intrinsic HTML `width`/`height` attributes when source dimensions are omitted, while keeping `key={src}` status reset and existing Cloudinary URL validation.
  - `src/components/storefront/product-card.tsx`: Arabic RTL `ProductCard` and `ProductCardSkeleton` reusing `ProductImage`, `formatEgp`, `discountPercent`, offer/discount badges and stock availability (`متوفر` / `غير متوفر`), with zero per-card queries.
  - `src/components/storefront/paginated-product-grid.tsx` and `src/lib/pagination.ts`: bounded 20-item `usePaginatedQuery` grid (`STOREFRONT_PAGE_SIZE = 20`) handling `LoadingFirstPage`, `CanLoadMore`, `LoadingMore`, `Exhausted`, empty non-final pages (`results.length === 0 && status === "CanLoadMore"` with bounded user-driven «تحميل المزيد»), duplicate load-more click guards, `INVALID_CURSOR` single auto-recovery + manual retry (`PaginationErrorBoundary`), error fallback (`ErrorState`), and offline/no-backend fallback via `useBackendAvailability()` (`BackendAvailabilityProvider` added in `src/providers/backend-provider.tsx`).
  - `src/lib/whatsapp.ts` and `src/lib/document-meta.ts`: shared WhatsApp/tel normalization (`normalizeWhatsappNumber`, `buildWhatsappUrl`, `buildProductInquiryText`, `buildTelHref`) and basic document SEO helpers (`useDocumentMeta`, `applyDocumentMeta`, `formatDocumentTitle`, `formatDocumentDescription`).
- Verification (2026-12-14): `npm run typecheck`, `npm run lint`, `npm run format:check`, targeted Vitest `tests/domain/storefront-helpers.test.ts` (5/5) and targeted Edge Playwright `tests/storefront-primitives.spec.ts` (3/3 at 360 px dark, 1440 px light, and edge-case pagination/error states, reusing the local Vite dev server via an external scratch config). No live mutations, Cloudinary operations, full regression, commit, push or deployment.
- Preserved pending items: banner cleanup verification after `2026-12-15 01:45:49` and `2026-12-15 02:20:31` local (exact HEAD lookups only, no manual deletion) and Phase 10 bundle/optimization work.
- Phase 08.2 adds one reactive `settings.getPublic` subscription in `PublicLayout`, shares it through the public outlet context and reused banner/footer props, and renders banner/title/alt, phone, WhatsApp, email and HTTPS social links. Loading, empty, query-error and unavailable-backend fallbacks preserve the RTL shell and avoid image proportion/layout shifts. No live mutations or Cloudinary operations.
- Phase 08.3 connects the home latest/offers grids, the offers route, and category detail routes to the existing bounded public queries. Category pages use `categories.getBySlug` and `products.listByCategory`; optional descriptions/images and 20-item reactive pagination reuse shared cards, images and SEO helpers. Loading, empty, unavailable, error and not-found states remain in the existing storefront shells. No live mutations, Cloudinary operations or backend changes.
- Phase 08.4 connects product routes to `products.getBySlug` and adds an accessible RTL gallery with primary image, thumbnails and keyboard navigation. It shows commerce, category, colors, stock and availability fields, approved marketplace links only for positive stock, and WhatsApp inquiries at positive or zero stock through shared settings/helpers. Loading, error, unavailable and not-found states are preserved without related products, favorites, sharing or search. No live mutations, Cloudinary operations or backend changes.
- Phase 08.5 verifies the complete approved Phase 08 route integration. Existing fixtures were updated for the final public-layout query surface. Reactive settings/category/product paths, bounded 20-item pagination, publication/visibility rules, SEO, both themes, RTL, keyboard and responsive states are covered by the isolated suite. Owner acceptance uses only synthetic Edge fixtures; live integration remains a separate owner-operated read-only check.
- Phase 09.1 Arabic search: added `src/pages/search-page.tsx` connecting `/search` route to `api.products.searchByName` with 20-item bounded pagination. Search terms persisted in URL query parameters (`/search?q=term`). Direct URLs, refresh, and browser back/forward navigation supported. Enabled header search input in `SiteHeader` to navigate to search page on form submit. Reused `PaginatedProductGrid`, `useDocumentMeta`, and `useBackendAvailability` helpers. Handle loading, empty results, unavailable backend states. SEO title/description follows search query. Regression: `tests/storefront-search.spec.ts` (5/5 at 360 px dark, 1440 px light) and fixture `tests/fixtures/storefront-search.tsx`. No backend changes, live mutations, Cloudinary operations, full regression, commit, push or deployment.
- Refresh investigation: owner fixture direct category/product refresh failed because it used `BrowserRouter` for a nested URL while the fixture HTML is served at `/tests/owner-acceptance.html`. The actual storefront `BrowserRouter` direct refresh is application-wide supported. Switched only the isolated owner fixture to `HashRouter`, preserving the application and all UI behavior.
- Remaining Phase 08 validation (2026-12-14): `npm run test:backend` passed 37 public checks plus 2/2 browser smoke; `npm run test:public-local` passed 37/37. Production Edge preview passed 26 and skipped 36 development/fixture-only checks; no production gate failed. Existing local Convex on `127.0.0.1:3210` returned `health.ping = "ok"`, six public categories and public settings with an empty social-link array; `listLatest` was bounded 20 items, terminal and empty. Read-only browser smoke reached `/`, `/categories/perfumes`, `/offers` and `/products/sample`; category/offers/home rendered, while the absent sample product showed the approved not-found state.
- Final owner acceptance (2026-12-14): isolated storefront acceptance passed 12/12 and live admin-to-storefront acceptance passed 12/12. Read-only final checks confirmed the original settings were restored, the six public categories remained visible, and `listLatest` was bounded, terminal and empty after the temporary product was deleted. Preserved pending banner cleanup, Phase 09.5 redesign scope and Phase 10 optimization items. No live mutations or Cloudinary operations were performed by this automation.

### Phase 07 completion checkpoint (`32c80cf`)

Phase 07 is complete on 2026-12-14 on `feature/admin-dashboard`. Final owner
acceptance passed 8/8 functional and 4/4 visual checks, including the shared
input height/padding and 8 px label-to-field spacing. The completion checkpoint
message is `feat: finalize admin dashboard and owner acceptance`; previous
checkpoints: 07.8B `53163a6`, 07.7C `3378f0a`, 07.7B `a465057`, 07.7A
`a628703`. Final complete validation: format, lint, strict typecheck, build
(558.02 kB Phase 10 warning), domain 136/136, backend 37 checks plus 2/2
browser, public-local 37/37, development E2E 50/50 and production preview 26
passed with 24 intentional development-only skips.

- Owner fixture acceptance: steps 1–5, 7 and 8 passed manually (7/8) in
  external Edge over the temporary `settings-fixture.html` harness. Step 6
  (banner upload) is automated fixture acceptance instead: the manual harness
  has no `/fixture-upload/*` interceptor, a harness limitation with no request
  to Cloudinary. The existing Playwright interception covers it (2/2 at 360 px
  dark and 1440 px light, including authorize/finalize/reserve/save/release).
  The harness was removed after the session.
- Owner live banner lifecycle (one synthetic image, original settings restored):
  upload, verification, save and persistence passed; a repeated save and
  metadata-only edits kept the same asset `attached`/1 with reference
  `settings`/`site` and the latest title/alt public; restoration cleared the
  banner and all contact fields and passed 5/5.
- Bug 1, reference integrity: after a successful banner save, any later
  ordinary save released the retained banner asset (`verified`/0) while
  settings still referenced it. Fixed by releasing only on replacement with a
  different asset or explicit removal (`src/pages/admin-settings-page.tsx`) and
  by rejecting release of a banner still referenced by `site` in
  `media.releaseAttachment`.
- Bug 2, cleanup lifecycle: detached banners were never deleted. Added
  `media.cleanupDetachedBanner`, which reuses the existing deletion-request
  worker with the shared 24-hour `UPLOAD_GRACE_MS`, scheduled for abandoned
  banner tickets in `authorizeUpload` and after a successful settings
  replacement/removal through `catalogDomain.detachSettingsBanner`. It protects
  active reservations, the published banner and assets referenced by value;
  failed or stale saves never queue the published banner. Cleanup is idempotent
  and worker retries are unchanged.
- Pending cleanup verification (read-only, 2026-12-14 ~02:25 local): public and
  admin settings are empty, both test assets are `verified`/0 with no
  references, no attached assets and no deletion requests yet.
  - Old banner `richtime/dev/k17es4e1fbnspm5p4910r7zh5x8m0tg4` → eligible
    `2026-12-15 01:45:49` local (`1797291949013`).
  - Second banner `richtime/dev/k17e1fhw34vw3s3szqv921rbh58m3qva` → eligible
    `2026-12-15 02:20:31` local (`1797294031062`); its earlier upload-grace job
    reschedules to the same due.
  - Cloudinary deletion stays pending until an exact-asset lookup (HEAD on each
    delivery URL) confirms removal; do not delete manually.
- Final validation after both fixes: format, lint, strict typecheck, build
  (558.78 kB tracked Phase 10 warning), domain 136/136, backend 37 checks plus
  2/2 browser, public-local 37/37, development E2E 47/47, preview 26 passed
  with 21 intentional development-only skips. No live mutation, forced cleanup,
  manual provider deletion, schema change, push or deployment. Phase 07.8C and
  08 were not started. 07.7D has no remaining scope: its only candidate was the
  obsolete checklist item now closed in `TASKS.md` (delivered in 07.5B, 07.6B
  and 07.7B).

### 07.8B integration polish (checkpoint `53163a6`)

- Product edit routes (`/admin/products/:productId/edit`) now resolve to the
  «المنتجات» destination, so the sidebar item stays highlighted and the shell
  header shows its label instead of the generic fallback. Navigation matching
  moved to `currentAdminDestination` (longest-prefix wins) and `AdminNav` uses
  it for `aria-current` and active styling.
- Category editing now blocks in-app navigation and unloads while edits are
  pending, reusing the product/settings `useBlocker` + `useBeforeUnload`
  pattern.
- Corrected the «منتج جديد» navigation description and removed the redundant
  incomplete «العروض»/«المخزون» navigation entries and placeholder routes;
  offers/stock editing remains in the products listing and commerce editor.
- Added targeted regressions: product edit navigation/shell (`admin-product-form`),
  category unsaved-change blocking (`admin-category-refresh`) and banner upload
  failure without reserve/save (`admin-settings`). Settings navigation blocking
  was already covered in the existing settings spec at both widths.
- Verified: `format:check`, `lint`, strict `typecheck`, targeted Playwright 11/11.
  Local checkpoint `53163a6`; nothing pushed or deployed.

### 07.8C final admin verification (completed)

- Complete suite passed on the final tree: `format:check`, `lint`, strict
  `typecheck`, build (558.02 kB main chunk, Phase 10 warning), domain 136/136,
  backend 37 checks plus 2/2 browser, public-local 37/37, development E2E
  50/50, production preview 26 passed with 24 intentional development-only
  skips. Development E2E requires the local `npx convex dev` deployment
  (`127.0.0.1:3210`) to be running; it is not a production deployment.
- Coverage check: every Phase 07 requirement maps to implemented UI/backend and
  automated coverage — 07.1 shell/RTL/navigation and auth gate; 07.2 categories;
  07.3 product media gallery; 07.4 product forms/publication; 07.5 listing
  filters/pagination; 07.6 commerce; 07.7 settings and banner lifecycle.
  Category, product, media, commerce and settings remain integrated through
  protected queries/mutations; domain and E2E suites cover stale revisions,
  reference integrity, cleanup scheduling and reactive updates.
- Routes, authentication, authorization and navigation: `adminSectionRoutes`
  derives from `adminNavItems`, so only the five implemented destinations are
  routed; `AdminPage` handles loading, anonymous redirect, unauthorized identity
  and the authorized `ADMIN` outlet; the shell adds the protected layer. All
  protected backend functions keep the shared server-side guard (auth and
  summary-security suites). No production route exposes `AdminSectionPage`; the
  placeholder component remains only in the development-only layout preview.
- Two verification-driven fixes: `frontend-foundation` now derives
  its nav/destination counts and route list from `adminNavItems` (was stale at
  7 links and included removed offers/inventory), and the dashboard quick
  actions mark every routed destination ready on the real admin base path
  instead of showing «غير مكتمل» on complete pages. Dashboard metrics remain
  deliberately pending (07.1 scope, not a Phase 07 requirement).
- Preview skips reviewed: 24 skips are all fixture/instrumentation/dev-only
  specs (synthetic Vite clients, source-module compression measurement and the
  development layout preview). No production admin flow is skipped; those flows
  run in development E2E.
- Limitations: production-preview admin flows are covered through real read-only
  backend tests; fixture-intercepted CRUD flows cannot run against the built
  bundle because they replace `src/main.tsx` at the Vite source level. The local
  anonymous Convex deployment must run for dev E2E and real-app preview checks.
- Pending banner cleanup verification is unchanged: both test assets are
  `verified`/0 with no references or deletion requests; verify removal by exact
  HEAD lookups after 2026-12-15 01:45:49 and 02:20:31 local. Do not delete
  manually.
- Phase 10 items remain: 558.02 kB initial chunk warning, route/bundle
  optimization and any performance review.

#### Owner-operated final admin acceptance checklist

1. Anonymous visit to `/admin` redirects to `/admin/login`; an unauthorized
   Google identity sees the denial page; the provisioned admin reaches `/admin`.
2. Sidebar/drawer shows exactly: نظرة عامة، المنتجات، منتج جديد، الأقسام،
   الإعدادات. On a product edit route «المنتجات» stays highlighted and the
   header shows its label. Collapse/expand, theme and logout work.
3. Categories: initialize the six approved sections, edit/reorder/hide/show,
   delete only an unused section; leaving with unsaved edits prompts once and
   keeps the edits when cancelled.
4. Products: create a draft with validated price/stock/links, upload/replace/
   remove images, publish and verify public visibility, edit commerce quickly,
   then filter/sort/paginate the listing. Cancel/leave prompts on unsaved edits;
   stale saves show the Arabic conflict message.
5. Settings: save contact/social fields, upload a banner, replace it, remove it,
   edit banner title/alt and save again; confirm validation errors and stale
   saves keep the previous banner. Confirm only on replacement/removal is the
   old asset detached.
6. Responsive/RTL: repeat the key flows at 360 px dark and 1440 px light; no
   horizontal overflow; Arabic copy and focus states are intact.
7. Banner cleanup acceptance: after the two grace deadlines, confirm both test
   assets are removed via exact HEAD lookups only; record the result. No manual
   deletion.
8. Do not enable billing, deploy, or change provider settings during this
   checklist.

### Input comfort polish (accepted)

- First visual review showed the real issue was external label-to-control
  spacing, not internal input padding: most admin fields used a wrapping
  `<label className="space-y-*">` whose inline `span` made the Tailwind stack
  margin ineffective, leaving ~4 px or less before the focus ring. The product
  creation form was correct because its `Field` wrapper uses a block `space-y-2`
  stack.
- Fix: the improved shared `Input` height/padding is retained (`min-h-11`,
  `px-3 py-2`). Every wrapping field label on categories, products filters,
  product commerce, product gallery and settings now uses
  `flex flex-col gap-2 text-sm`, giving a reliable 8 px external gap for inputs,
  textareas and selects. The product creation form was not changed.
- Verified computed external gap = 8 px on settings inputs, category
  input/select/textarea/order, product filters input/select and the product-form
  reference fields; focus ring has 5 px clearance and no box shift; RTL and LTR;
  360 px dark and 1440 px light. `format:check`, `lint`, strict `typecheck` and
  targeted Playwright 21/21 passed.
- No design-token, backend, functionality, commit, push or deployment change.
  Owner visual acceptance passed 4/4 and the final completion checkpoint includes
  these fixes. Phase 08 not started.

### 07.7C owner acceptance (isolated fixtures)

Reuse the existing local Vite server (`http://localhost:5173`) and run:
`npx playwright test tests/admin-settings.spec.ts --headed` (Edge:
`$env:PLAYWRIGHT_CHANNEL = "msedge"`). A temporary Playwright config pointing
at the running server is acceptable and must be removed afterwards. No real
catalog row, settings row or provider asset is touched.

1. Settings open prefilled: banner title, banner image, phone, WhatsApp,
   email and the Facebook link; switching themes keeps the form intact.
2. Adding then removing a social-link row returns to one row.
3. An invalid email shows an Arabic alert and sends no save request.
4. Clearing WhatsApp and saving reports success exactly once, with the save
   button disabled while pending.
5. A forced stale revision shows the Arabic stale message with a reload
   action; saving again succeeds.
6. Uploading one synthetic PNG verifies, reserves and previews the banner;
   saving records the asset and releases the replaced banner.
7. Editing without saving and trying to leave shows the unsaved-changes
   confirmation; dismissing stays, accepting navigates away.
8. At ~360 px there is no horizontal overflow and the layout stays RTL.

Owner session on 2026-12-14 in external Edge over the temporary
`settings-fixture.html` harness: steps 1–5, 7 and 8 passed manually (7/8).
Step 6 (banner upload) cannot succeed in a manual browser because the fixture
upload endpoint `/fixture-upload/*` is only intercepted by Playwright's
`page.route`; the Vite dev server answers it with the SPA HTML fallback, so
`directUpload` fails JSON parsing. This is a harness limitation, not an
application bug: no request reached Cloudinary. Step 6 was instead validated
with the existing Playwright interception (`admin-settings` spec, 2/2 at
360 px dark and 1440 px light, including authorize/finalize/reserve/save/
release assertions) and is recorded as automated fixture acceptance, not
manual acceptance. The temporary harness was removed after the session.

### 07.7C live banner lifecycle (owner-operated, separate)

Run this only after fixture acceptance, on the linked local backend
(`npm run dev:backend` already running), signed in as the owner. It uses one
synthetic image and restores the original settings afterwards. You need one
small PNG (the test fixtures under `tests/fixtures/owner-product/` are
suitable). Do not delete anything in Cloudinary manually; provider cleanup,
if any, goes through the app's deletion queue.

1. Open `http://localhost:5173/admin/settings` and note the current banner
   title, image and alt text. Also note phone, WhatsApp and email.
2. Save once with no changes to confirm the current row loads and saves.
3. Upload the synthetic PNG, set alt text to `بنر اختبار القبول`, and save.
   Confirm the banner preview updates and the public home banner changes.
4. Try saving with a stale page: open the settings page in a second tab,
   save there, then save in the first tab. Expect the Arabic stale message
   and that the published banner stays the one from the successful save.
5. Remove the banner image and save. Confirm the public banner disappears.
6. Restore the original banner (re-upload the original image or paste back
   the original title/alt) and re-enter the original phone, WhatsApp, email
   and social links exactly as noted in step 1, then save.
7. Reload the settings page and the public home page; confirm the original
   values are back. If the restored image differs (re-upload), note it in
   the acceptance reply; do not delete assets manually.

Results (2026-12-14): upload, verification, save and persistence passed; a
repeated save and metadata-only edits kept the same asset `attached`/1 with
reference `settings`/`site` and the latest title/alt public; restoration passed
5/5 and left public and admin settings empty.

### Banner cleanup lifecycle

Banner assets now follow the same cleanup policy as product uploads:

- `media.cleanupDetachedBanner` runs through the existing deletion-request
  worker after a 24-hour grace period (`UPLOAD_GRACE_MS`) measured from the last
  use. It only acts on banner assets that are unreferenced, not published by
  settings and past the grace period; active reservations, the published banner
  and assets referenced by value are left untouched.
- `media.authorizeUpload` schedules the banner cleanup path for abandoned banner
  tickets, like product tickets.
- After a successful settings replacement or removal, `settings.saveAdmin`
  detaches the previous banner through `catalogDomain.detachSettingsBanner` and
  schedules `cleanupDetachedBanner`. Failed or stale saves throw before that
  block, so the published banner is never queued for deletion.
- Cleanup is idempotent and retry-safe: an existing deletion request short
  circuits, a `deleting` asset is not eligible again, and the worker keeps its
  existing retry/backoff behaviour.

Status on 2026-12-14 (~02:25 local, read-only): settings are empty and no asset
is attached. Both live test assets are detached (`verified`, referenceCount 0,
no references, no deletion requests). Automatic cleanup is scheduled but still
pending, because the grace period is measured from the most recent use:

- Old banner `richtime/dev/k17es4e1fbnspm5p4910r7zh5x8m0tg4` → eligible
  `2026-12-15 01:45:49` local (`1797291949013`).
- Second banner `richtime/dev/k17e1fhw34vw3s3szqv921rbh58m3qva` → eligible
  `2026-12-15 02:20:31` local (`1797294031062`); its earlier upload-grace job
  reschedules to the same due.

Record provider deletion as pending until an exact-asset lookup (HEAD on each
delivery URL) confirms removal after both timestamps. Do not delete manually.

## 07.7B checkpoint

Phase 07.7B approved and checkpointed at `a465057`
(`feat: implement website settings administration interface`).

- `src/pages/admin-settings-page.tsx` is the Arabic RTL settings form wired at
  `/admin/settings` (lazy route, nav description updated). It loads
  `settings.getAdmin`, edits banner title/alt, phone, WhatsApp, email and a
  dynamic social-link list (add/edit/remove, max 20), and saves through
  `settings.saveAdmin` with the loaded `expectedUpdatedAt`. Blank optional
  fields clear their values. Submission is single-flight, server codes map to
  Arabic messages, stale saves offer a reload of the latest row, and a
  data-router blocker plus beforeunload guard unsaved changes.
- Banner upload reuses the approved media lifecycle: `prepareImage`,
  `media.authorizeUpload` with `assetType: "banner"`, `directUpload`,
  `mediaNode.finalizeUpload`, then `media.reserveAttachment` with
  `referenceType: "settings"`, `referenceId: "site"`. `settings.saveAdmin` now
  accepts `bannerAssetId`/`bannerAlt` and builds the banner image server-side
  from the verified asset (owner, type and attachability checked with
  `canAttachMediaAsset`); `bannerAssetId: null` clears it. Unsaved reservations
  are released on abandon, replacement or retry; replaced saved assets are
  released only after a successful save. `protectedCatalogMutation` now also
  passes the admin user ID to handlers; `STALE_SETTINGS` was added to the domain
  error codes. `getAdmin` returns `bannerAssetId` for owned banners.
- `src/lib/settings-form.ts` reuses the server validators (`optionalText`,
  `phone`, `settingsEmail`, `normalizeSocialLink`) client-side so invalid input
  never reaches the mutation. Domain coverage grew to 5/5 (stale guard, verified
  banner binding, foreign-asset rejection, banner clearing). Focused Playwright
  `tests/admin-settings.spec.ts` (360 px dark, 1440 px light) passed 2/2 for
  prefill, link add/remove, invalid-email blocking, clearing WhatsApp,
  single-flight save, stale recovery, banner upload/reserve/release payloads,
  unsaved-navigation blocking and no horizontal overflow, using a temporary
  config that reused the existing local Vite server and was removed afterwards.
- Verified `npm run typecheck`, `npm run lint`, targeted domain settings tests
  (5/5) and the targeted Playwright spec (2/2). No live mutation, real
  Cloudinary call, schema change, full regression, commit, push or deployment.
  Phase 07.7C was not started.

## 07.7A checkpoint

Phase 07.7A approved and checkpointed at `a628703`
(`feat: implement protected website settings management`). It added protected
`settings.getAdmin`/`saveAdmin` over the shared `saveSettingsDomain` with
focused domain tests (4/4 targeted at the time).

## 07.6 acceptance

Phase 07.6C verification completed locally on 2026-12-14 on
`feature/admin-dashboard`, approved at `ff372cc`.

- Added two focused domain regressions in
  `tests/domain/product-management.test.ts` (23/23 targeted). Quick commerce
  edits produce the same product, summary and grant as re-saving those exact
  values through the full editor. On a published pair, changing price, old
  price, stock, offer flag and links updates `listAdmin` stock/offers filters,
  keeps `productSummaries` and `publicationGrants` bound, adds/removes the
  product from public `listOffers`, hides marketplace links at zero stock, and
  leaves gallery images and `mediaAssets.referenceCount` unchanged. A stale
  revision rejects atomically without touching stock, images or media.
- Complete validation passed: format, lint, strict typecheck, domain 126/126,
  backend 37 checks plus 2/2 browser, public-local 37/37, development E2E 45/45,
  and production preview 26 passed with 19 intentional development-only skips.
  Build passed with the existing 558.39 kB main-chunk warning tracked for
  Phase 10. No live database mutation, Cloudinary call, schema change, commit,
  push or deployment.
- Owner acceptance passed 8/8 on 2026-12-14 in an external browser using the
  synthetic commerce fixture only. Chrome was not installed on the review
  machine, so the owner reviewed in external Edge via the temporary
  `commerce-fixture.html` harness, which reused the existing local Vite server
  and contacted neither Convex nor Cloudinary. The harness and temporary
  Playwright config were removed afterwards; no live data or provider state
  changed.

### 07.6C owner acceptance (isolated fixtures)

Owner-operated session on 2026-12-14: 8/8 passed. With the existing local Vite
server running, the temporary `commerce-fixture.html` harness loaded
`tests/fixtures/admin-product-router.tsx` at `/admin/products`. The owner
verified the card badges and discount, prefilled quick editor, invalid-price
blocking, clearing old price and both links with zero stock and offer off,
reactive row update, single-flight saving, stale-revision recovery, theme
switching, 360 px RTL layout without horizontal overflow and closing the editor.
No real catalog row was read or written; the harness was removed after the
session.

For reference, the same checks can be replayed headlessly with
`npx playwright test tests/admin-product-commerce.spec.ts` (Edge:
`$env:PLAYWRIGHT_CHANNEL = "msedge"`).

## Previous checkpoint

Phase 07.6B approved and checkpointed at `98baa16`
(`feat: implement quick commerce editing interface`). It added the inline quick
editor, the shared commerce parsing/discount module and focused fixture tests
(4/4 targeted).

## 07.6A checkpoint

Phase 07.6A approved and checkpointed at `8f40254`
(`feat: implement protected commerce management operations`). It added the
protected partial commerce mutation reusing existing validators, media guard
and projection, with focused domain tests (21/21 targeted).

## 07.5 acceptance

Owner visual acceptance passed 8/8. The 07.5C integration verification used
isolated fixtures; no live database, Cloudinary or network mutation was
performed.

- Targeted product-management tests passed 19/19, including lifecycle updates
  and a 5,000-product fixture. Sparse publication/offers/stock results were
  paged without duplicate or missing matches across all returned pages.
- Authorization rejects anonymous and other identities; listing DTO remains
  compact and bounded to 20 rows per requested page.
- Final validation passed: format, lint, strict typecheck, domain 122/122,
  backend 37/37 plus 2/2 browser, public-local 37/37, development E2E 43/43,
  and production preview 26 passed with 17 intentional development-only skips.
- Build passed with the existing 558.39 kB main-chunk warning tracked for
  Phase 10.
- Live catalog load was not part of visual acceptance, and no Phase 07.6 work
  was started.

Owner visual acceptance should use external Chrome at
`http://localhost:5173/admin/products`, mobile and desktop, light/dark themes.
Use only existing approved test data; do not create, edit, publish or delete
records during this visual pass.

## Earlier checkpoint

Phase 07.5B implemented locally on 2026-12-13, uncommitted on
`feature/admin-dashboard`. It replaces the placeholder product section with an
Arabic RTL listing backed by `products:listAdmin`, with debounced search,
category/publication/stock/offers filters, newest/oldest sorting and cursor
pagination. Create/edit navigation and existing protected actions are reused.
The listing is reactive and never loads the full catalog client-side.

- Mobile and desktop UI cover loading, empty, filtered and populated states.
- Targeted Playwright regressions passed at 360 px dark and 1440 px light.
- Phase 07.5C is not started.

## Previous implementation

Phase 07.5A is checkpointed locally at `86a8ac0` on `feature/admin-dashboard`.
It adds one protected admin product-list query with
server cursor pagination, indexed publication/category/offers paths, Arabic
name search, stock/publication/offers filters and newest/oldest sorting.
Published and unpublished products are both listed. Listing DTOs are compact
and expose primary image, price, stock, category and publication status only.

- `convex/products.ts` enforces `requireAdmin` and uses existing product indexes
  and search index; no UI or live catalog mutation was added.
- Targeted authorization, filter, search, pagination and compact-DTO coverage
  was added to `tests/domain/product-management.test.ts`.
- Typecheck and lint passed. Targeted product-management tests passed 18/18.
  Phase 07.5B is not started.

## Previous checkpoint

Phase 07.4 is ready for local checkpoint on `feature/admin-dashboard`.
Approved 07.4B checkpoint `4a1e420c493e9847c7e6227cff5af1c03c5bb23e`.
Phase 07.4C owner-operated verification passed 13/13 on 2026-12-13.

The live retry confirmed Cloudinary `401 Invalid Signature`. Convex now signs
the exact `public_id` suffix sent in browser FormData, while the full public ID
remains unchanged for tickets, verification, references and deletion. The media
regression failed before the fix and passed after it (19/19). No credentials,
configuration or live catalog state changed during the fix.

- Live evidence: uploads, draft persistence, editing, reorder, publish, live
  edit, unpublish and deletion passed; cleanup returned zero references,
  completed deletion requests and exact Cloudinary `404` for both originals.
- Availability is stock-based (`stock > 0`) and independent of optional purchase
  links. The admin message is consistent and requires no wording change.
- Final validation after the signature fix: formatting, lint and strict
  typecheck passed; domain 120/120; backend 37/37 plus 2/2 browser; public-local
  37/37; development E2E 41/41; production preview 26 passed with 15 intentional
  development-only skips. Build passed with the tracked 558.19 kB main-chunk
  warning for Phase 10. The live 13/13 smoke was owner-approved and both exact
  Cloudinary originals were confirmed absent.

- `src/components/admin/{product-publication,product-form,product-gallery}.tsx`,
  `src/pages/admin-product-page.tsx` and `src/lib/product-form.ts` add saved
  status, eligibility, confirmations, protected revision checks and safe
  withdrawal even with inconsistent attachments. Dirty forms block actions.
- `convex/categories.ts` preserves a null synchronization cursor.
  `convex/media.ts` and `src/components/admin/use-product-gallery.ts` renew
  temporary verified uploads hourly while the editor runs. Cleanup rechecks
  the 24-hour window after verification or renewal. Suspended or offline
  editors may miss renewals. Attached and verifying assets remain protected.
- Tests changed in `tests/{admin-product-gallery.spec.ts,domain/product-management.test.ts,fixtures/admin-product-router.tsx}`.
  Added two synthetic PNGs under `tests/fixtures/owner-product/`, PRODUCT_SMOKE,
  TASKS and this handoff. Domain 119/119, backend 37/37 plus 2/2 browser,
  public-local 37/37, development 41/41, preview 26 passed with 15 intentional
  development-only skips. Typecheck, lint, formatting and build passed. Main chunk
  warning 558.19 kB. Performance comparison passed on resume after Windows
  fixture cleanup recovery. See TASKS. No billing, push or hosted deployment.
  Completion commit and Phase 07.5 await owner approval.

## Phase 07.4B verification

Phase 07.4B verified locally on 2026-12-13, uncommitted on
`feature/admin-dashboard`. Approved 07.4A local checkpoint
`2bdda2f316e29cba292ab8fe8ff08e574dbb49ae`.

- `src/components/admin/{product-form.tsx,product-gallery.tsx,use-product-gallery.ts}`
  and `src/lib/product-form.ts` integrate sequential compression, authorized
  upload, progress, cancellation, retry, preview, alt text, ordering, primary
  selection and removal. Only verified asset IDs and presentation fields
  enter gallery writes. Saved references change with the product transaction.
- `convex/products.ts` returns protected attachment previews. `convex/media.ts`
  schedules a check for each new product ticket after 24 hours. Only expired,
  unreferenced tickets in the exact issued namespace enter the existing
  deletion queue. Stuck verification and namespace mismatches require review.
- Changed `tests/admin-product-gallery.spec.ts`, `tests/fixtures/admin-product-router.tsx`,
  `tests/domain/product-management.test.ts`, HANDOFF and TASKS. Typecheck,
  lint, targeted domain 36/36 and Edge 10/10 passed with synthetic uploads.
  No real provider operations, product entries, publishing UI, full suite,
  push or hosted deployment. Owner review pending before commit or 07.4C.

## Phase 07.4A verification

Phase 07.4A verified locally on 2026-12-13, uncommitted on
`feature/admin-dashboard`. Approved 07.3C checkpoint
`6c5bdecaa97b455d8d6e71c01b007a37c2187797`.

- Resumed `npm run dev:backend` on the existing linked local instance.
  Checked the saved project, selector, database, credentials and free ports
  before startup. Live instance identity matched. Environment file, stored
  credentials and project binding were unchanged. The watcher remains active.
  Public reads returned six categories and no visible products.
- `src/app/{app,admin-routes}.tsx`, `src/components/admin/{admin-chrome,admin-shell,product-form}.tsx`,
  `src/pages/{admin-dashboard-page,admin-product-page}.tsx`, `src/lib/product-form.ts`,
  package manifest and lockfile implement the protected Arabic form.
  React Router's data router supports unsaved navigation blocking.
  `/admin/products/new` creates a draft and opens `/admin/products/:productId/edit`.
  Edits send the original revision and omit the gallery. Product listing,
  upload and publication controls remain out of scope.
- Updated HANDOFF and TASKS. Tests in `tests/domain/product-form.test.ts`,
  `tests/admin-product-form.spec.ts` and `tests/fixtures/admin-product-router.tsx`.
  Typecheck and lint passed. Targeted domain 2/2 and Edge 7/7 passed.
  Product writes were simulated in memory. No live save, provider operation,
  full suite, push or hosted deployment. Owner review pending before the
  completion commit or Phase 07.4B.

## Phase 07.3C verification

Phase 07.3C verified locally on 2026-12-13, uncommitted on
`feature/admin-dashboard`. Approved 07.3B local checkpoint
`2ca4378b06f5c2d707bb58c4c2c7f2068300c6cc`.

- `convex/{products,catalogDomain,summaryProjection,validation}.ts` add
  protected `products.publishAdmin` and `unpublishAdmin` using the product
  ID and latest `expectedUpdatedAt`. Publishing and active edits require a
  settled visible category, existing summary, verified owned gallery and
  valid fields. Withdrawal clears both flags and revokes the grant even
  with broken media. Published deletion reuses transactional media cleanup.
  `convex/media.ts` received formatting only.
- Updated `tests/domain/product-management.test.ts`, `tests/performance/run.mjs`,
  HANDOFF and TASKS. Typecheck, lint, formatting, build, domain 115/115,
  backend 37/37 plus 2/2 browser, public-local 37/37, development E2E 30/30,
  preview 26 passed with four development-only skips and paired performance
  passed. See TASKS for isolation and retries.
- The project Convex dev uploader was stopped before backend edits to
  prevent automatic synchronization and remains stopped. No linked writes,
  real provider operations, UI, push or deployment. Inconsistent media
  must be reconciled before republishing or deleting. Owner review pending.
  No 07.3C commit or Phase 07.4 authorization.

## Phase 07.3B verification

Phase 07.3B verified locally on 2026-12-13, uncommitted on
`feature/admin-dashboard`. Approved 07.3A local checkpoint
`201af77367224b8692efcd7e0458313662bea0d4`.

- `convex/{products,catalog,catalogDomain,media,mediaNode}.ts` integrate
  ordered galleries with protected product writes and the existing projection
  transaction. Create/update accept an optional gallery of asset IDs, primary
  flags and alt text. Omission preserves images on update. Use the latest
  `getAdmin.updatedAt` as `expectedUpdatedAt` for gallery updates and edits
  or deletion with media. Only drafts can be deleted. Unmatched legacy
  references require reconciliation. Standalone product reserve/release is blocked.
- Detached assets enter the deletion queue atomically. Each scheduled job
  targets one request, rechecks references and retries provider failures up
  to three total attempts. Review failed requests manually.
- `tests/domain/product-management.test.ts`, HANDOFF and TASKS updated.
  Typecheck, lint and domain (111/111) passed with isolated fixtures and
  frozen provider jobs. No linked writes, live provider checks, UI or deployment.
  Owner review pending. No 07.3B commit or 07.3C authorization.

## Phase 07.3A verification

Phase 07.3A verified locally on 2026-12-13. Phase 07.2 was approved at
`7e87d7348f30f9cc3362fb78e304958924028fce` on `feature/admin-dashboard`.
Changes remain uncommitted.

- `convex/{products,catalog,fields,validation,schema}.ts` add protected
  `products.createAdmin`, `updateAdmin`, `getAdmin` and `deleteAdmin`.
  Writes use the existing catalog transaction and projection logic.
  Updates replace editable draft data and preserve the slug if omitted.
  Only inactive, unpublished drafts without gallery images or indexed
  media reservations can be edited or deleted. The new index is
  `mediaAssets.by_reference`. No linked database operations or deployment.
- `tests/domain/product-management.test.ts` uses synthetic sessions with
  the real admin guard. Updated HANDOFF and TASKS. Typecheck and lint
  passed. Domain passed 106/106 after resolving sandbox worker restrictions
  and supplying the isolated session lookup. No other validation ran.
- Owner review pending. No product UI, attachment integration or publication
  controls. Phase 07.3B requires separate approval.

## Historical Phase 04.6 checkpoint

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

## Phase 06.2 secure upload implementation checkpoint

Phase 06.2 is implemented on branch `feature/cloudinary` from checkpoint
`30c1a01`. It does not create a completion commit. Existing modification
`src/pages/admin-login-page.tsx` remains unmodified by Cloudinary changes.

- Added `mediaAssets` and `mediaDeletionRequests` to the Convex schema and
  generated API/data-model types.
- Added a protected 10-minute upload authorization mutation with server public
  IDs, fixed folder, `overwrite=false`, image-only endpoint, allowlisted formats,
  10 pending tickets and 10 authorizations per 10-minute bucket limits.
- Added consume-once `verifying` finalization, provider Admin API verification,
  500 KiB/4096 px limits, format/resource/folder/public-ID/cloud/asset-ID/version
  validation and secure delivery URL checks.
- Added attached-reference reservations, reference-protected deletion requests,
  abandoned/expired states, bounded reconciliation and three-retry deletion
  requests. No bulk deletion primitive is exposed.
- Added native browser image MIME/size/dimension validation, EXIF-aware
  canvas decoding, WebP/PNG/JPEG output, metadata removal by re-encoding,
  direct-upload progress/cancellation and bounded retries in application code.
- Cloudinary environment availability was checked without printing values:
  all four required variables exist in the linked environment.
- No real Cloudinary upload, provider verification, deletion or billing/account
  operation was performed.

## Phase 06.2 validation checkpoint

- `npm run lint` passed after the media lifecycle boundary was added to ESLint's
  explicit Convex module allowlist.
- `npm run typecheck` passed.
- `npm run format:check` passed.
- `npm run build` passed.
- `npm run test:domain` passed 86/86, including signed parameter stability,
  missing configuration, replay/expiry, invalid metadata, size/dimension and
  attachment/deletion race guards.
- `npm run test:backend` reached 37 public checks passed and 2/2 browser checks
  passed; the runner then encountered an existing Windows `EBUSY` temporary
  directory cleanup lock.
- `npm run test:public-local` reached 37/37 assertions passed; the same Windows
  `EBUSY` cleanup lock stopped the runner after assertions completed.
- `npm run test:e2e` passed 26/26.
- Final Git status preserves the existing
  `src/pages/admin-login-page.tsx` modification and contains no staged files.

## Phase 06.2 final review and live-smoke gate

### Windows cleanup

The root cause was a run-owned Convex executor process retaining fixture
handles after `convex dev --once` returned. The original `rm` max-retries only
waited briefly and did not dispose the executor. The runner now snapshots
Windows Convex executor PIDs before each disposable run, disposes only newly
created run-owned executors after the report, and uses bounded `fs.rm` retries
plus a Windows-native fallback for the exact owned directory. It never stops
the linked owner backend PID or deletes `.convex/local/default`.

Verification:

- `npm run test:backend`: exit 0, 37 public checks and 2/2 browser checks.
- `npm run test:public-local`: exit 0, 37/37 checks.
- no `public-query-test-*` directory remains under `.convex`.
- the owner linked backend remains available at its original local port and
  PID; only its existing `convex-local-backend.exe` process remains.

### Media security findings

Confirmed controls:

- authorization and every lifecycle mutation/query requiring live
  administrator authorization call `requireAdmin`;
- public IDs and folder parameters are server-generated and allowlisted;
- overwrite is disabled and only image resources/formats are accepted;
- finalization is consume-once and independent from the one-hour provider
  signature window;
- metadata is re-fetched with provider Admin API credentials and validated
  against public ID, folder, asset ID, version, format, size, dimensions and
  secure URL;
- attachment and deletion are serialized through Convex transactions and
  reference counts;
- deletion requires an existing owned, namespace-matched asset and is protected
  against arbitrary public-ID deletion;
- an early provider 404 does not remove the ticket record: it is marked failed
  with retry state and can be reconciled to a late upload;
- retries and deletion requests are bounded, and there is no bulk deletion.

No additional security fix was required beyond idempotent attachment
reservation, namespace matching before deletion, retry-at tracking and
reconciliation attempt tracking.

### Live smoke test

The linked deployment resolves and all four Cloudinary environment variables
are available without exposing values. No real Cloudinary upload, variant,
deletion or catalog product was created. Billing status cannot be verified
by the application and remains an owner-console gate.

The live smoke was not run because `/admin` is only a placeholder and exposes
no upload control. The owner must perform the authenticated browser smoke in
the application. Exact procedure:

1. Confirm the Cloudinary Console uses one Free account, billing is disabled
   and no add-on is active.
2. Open the protected `/admin` route and confirm the owner Google identity is
   authenticated and remains the only administrator.
3. Use the owner-approved smoke control or an authenticated application session
   that calls only `media.authorizeUpload`, `prepareImage`,
   `directUpload`, `mediaNode.finalizeUpload`,
   `media.reserveAttachment`, `media.releaseAttachment` and
   `media.requestDeletion`.
4. Use one synthetic image below 50 KiB and the generated development public
   ID only. Do not create a product or variants.
5. Reconcile replay, delivery, reference protection and provider deletion. If
   provider deletion or verification is ambiguous, stop and preserve tracking.

## Phase 06.2 live-smoke UI checkpoint

- Added a development-only lazy-loaded smoke panel inside the authenticated
  protected `/admin` route. The production build contains no smoke-panel text.
- The panel uses the existing `prepareImage`, `directUpload`,
  `media.authorizeUpload`, `mediaNode.finalizeUpload`,
  `media.reserveAttachment`, `media.releaseAttachment`, and
  `media.requestDeletion` boundaries. It creates one local 32×32 synthetic
  PNG and compresses it through the existing utility below 50 KiB.
- Ambiguous direct uploads reconcile through the original ticket/public ID;
  they never issue another upload authorization or public ID.
- No backend public debug endpoint or privileged browser upload shortcut was
  added. `requireAdmin` and Convex Auth remain mandatory.
- Automated verification passed: lint, strict typecheck, production build,
  and 87/87 domain tests. The production build was checked and contains no
  smoke-panel text or module identifiers.
- Live provider results, delivery confirmation and deletion are owner-interaction
  gates and are intentionally not claimed.

### Live 404 reconciliation follow-up

- The first live finalization returned `MEDIA_PROVIDER_NOT_FOUND`; this was
  recorded as an expected provider propagation ambiguity, not as a successful
  upload.
- `beginFinalization` now permits one bounded provider recheck for the same
  owned ticket/public ID only when the previous finalization failed with
  `MEDIA_PROVIDER_NOT_FOUND` or `MEDIA_PROVIDER_TIMEOUT`. Successful and
  already-consumed tickets remain replay-protected.
- The temporary panel relabels its reconciliation action and never calls
  `authorizeUpload` or direct upload again during reconciliation.
- Revalidated lint, strict typecheck, 87/87 domain tests and the production
  build. Live Cloudinary success/deletion remains unconfirmed.

### Second live provider 404

- A second browser call to `mediaNode:finalizeUpload` returned
  `MEDIA_PROVIDER_NOT_FOUND` for the same original public-ID reconciliation.
- This is not treated as a successful upload or finalization. The original
  smoke asset remains unresolved; no second upload or second public ID was
  created.
- Stop further reconciliation and deletion until the owner can verify Cloudinary
  provider state manually. Do not request arbitrary public-ID cleanup or create
  a replacement asset.

## Phase 06.2 live 404 root cause

- Convex inspection found the latest owner ticket and lifecycle record:
  public ID `richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4`, status `failed`,
  owner-matched and in namespace `richtime/dev`.
- Provider inspection was limited to `richtime/dev` and found the legacy asset
  `richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4`, with
  `asset_folder=richtime/dev`, no separate `folder` field, 32×32 WebP, and
  delivery type `upload`.
- The exact root cause was duplicated folder semantics: browser upload sent both
  `folder=richtime/dev` and full `public_id=richtime/dev/<ticket>`, so
  Cloudinary prepended the folder and stored the doubled public ID.
- The lookup now checks the canonical public ID, then only the exact legacy
  doubled public ID derived from the owned ticket. Path segments are encoded
  for the Admin API. Verification accepts `asset_folder` and validates the
  actual provider public ID, namespace, cloud, format, size, dimensions and URL.
- Future direct uploads send only the ticket suffix as `public_id` while keeping
  `folder=richtime/dev`.
- Provider inventory also showed two older synthetic assets from earlier
  attempts. No asset was deleted or reset, and no new upload ticket was created
  during debugging.

### Latest reconciliation finding

- The latest ticket `k1708bpnk5ad0yqaft5bw2zrrx8kybmg` had no asset in the
  Cloudinary development inventory; its canonical and legacy public-ID
  lookups both returned 404.
- The provider inventory confirms the earlier asset
  `richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4` exists and
  belongs to `asset_folder=richtime/dev`.
- The lifecycle now persists the provider's actual public ID during
  finalization/reconciliation, so later delivery and deletion use the real
  legacy public ID instead of the canonical ticket value.
- The temporary development panel adds an owner-operated button that
  reconciles only this exact original asset. It does not generate a ticket,
  perform direct upload, or change namespaces.

### Wrong deletion-request recovery

- One smoke panel request used the latest canonical ticket public ID rather than
  the reconciled provider public ID. It created a pending deletion request for
  `k1708bpnk5ad0yqaft5bw2zrrx8kybmg`, which has no Cloudinary asset.
- No provider deletion processor run is recorded. The actual legacy asset
  `k173v7egmpw78qkc2gq78hrneh8kyga4` remained present and verified.
- The panel now deletes only `uploadResult.public_id`, and a protected cancel
  mutation can invalidate the wrong pending request and return its unrelated
  Convex ticket to failed without changing the legacy asset.

### Expired legacy ticket reconciliation

- The original legacy asset ticket later returned `MEDIA_TICKET_EXPIRED`.
- Failed provider-not-found and provider-timeout reconciliation may now bypass
  ticket expiry only when the live owner matches, the requested public ID
  matches the stored ticket, and no other lifecycle state is eligible.
- Ordinary pending-ticket expiry remains unchanged. Replay and mismatched
  public-ID checks remain fail-closed.

### Generic reconciliation removal

- The smoke panel no longer exposes reconciliation against arbitrary/current
  authorization state. The legacy `k173...` asset has one exact recheck control
  bound to its verified provider public ID and namespace.
- A verified asset may be provider-rechecked only by the owner for the exact
  owned public ID, cloud, environment namespace and existing provider asset ID.
- Final validation passed lint, strict typecheck, 92/92 domain tests,
  production build and repository formatting.

### Verified legacy asset expiry fix

- The exact legacy asset recheck now also bypasses `authorizationExpiresAt`
  when the record is already `verified` and still matches owner, public ID,
  cloud, environment and provider asset ID.
- A failed provider reconciliation bypass remains limited to exact
  provider-not-found/timeout records. Ordinary pending expiry remains enforced.

### Phase 06.2 live smoke final state

- Owner-confirmed one disposable synthetic asset was reconciled and deleted.
- Cloudinary exact lookup for
  `richtime/dev/richtime/dev/k173v7egmpw78qkc2gq78hrneh8kyga4` returned
  HTTP 404 after deletion.
- Convex `mediaAssets.k173...` changed to `deleted`.
- Convex deletion request `k575...` changed to `completed`.
- Scheduled execution `kc22...` completed with `kind: success`.
- An earlier scheduled execution `kc20...` failed with `UNAUTHENTICATED`
  because the internal action incorrectly required a browser owner session.
  The internal media actions were corrected and the later execution succeeded.
- The temporary development-only smoke panel was removed after live
  verification. The lifecycle audit records remain intact.
- Final acceptance verification after cleanup: lint passed, strict typecheck
  passed, repository formatting passed, production build passed, domain
  92/92 passed, public-local 37/37 passed, backend smoke 37 public checks plus
  2/2 browser checks passed, and E2E 26/26 passed in both development and
  production preview.
- No temporary smoke-panel code remains in source or production build output.
- Regression coverage includes exact/legacy provider public-ID reconciliation,
  exact lookup ownership and namespace guards, provider metadata verification,
  failed-provider retry bounds and verified-asset recheck guards.
- Internal reconciliation/deletion actions no longer call the browser-owner
  authorization guard; scheduled execution remains internal and server-only.
- No credentials, tokens, local database state or temporary smoke artifacts
  are approved for staging; no billing activation or production deployment
  occurred.

### Remaining limitations

- The complete catalog/dashboard media UI remains deferred to Phase 07.
- Manual database and Cloudinary backup plus verified restoration remain
  mandatory before production launch.
- Provider account usage limits and exact per-account limits must be rechecked
  in the Cloudinary Console before production.
- Billing, deployment, push and Phase 06.3 remain intentionally not authorized.

## Phase 06.3 implementation checkpoint

Phase 06.3 is implemented on branch `feature/cloudinary` at stable base
`d4d6deb7a9cf841bff2ab4b7653f6358eed277ce`; no completion commit or GitHub
push is made. `src/pages/admin-login-page.tsx` was not modified and no
temporary smoke UI remains.

Changed implementation:

- Improved `src/lib/image-upload.ts` for EXIF-oriented canvas decoding,
  JPEG/PNG/WebP encoding, transparent PNG preservation, metadata re-encoding,
  explicit 15 MiB/500 KiB/4,096 px limits and pre-aborted upload rejection.
- Added `src/lib/cloudinary-delivery.ts` and reusable
  `src/components/media/product-image.tsx` with stable aspect ratio,
  lazy/eager policy, async decoding, Arabic alt text and loading/error
  fallbacks. Existing product metadata and compact read models are unchanged.
- Added synthetic browser compression coverage and 96 domain tests for media
  security, delivery URL safety and component markup.

Measured Edge fixture results after smallest-candidate selection were photograph
130,826 B WebP, detailed texture 67,211 B PNG, text 14,270 B WebP,
transparency 16,084 B WebP and portrait 6,688 B WebP. The detailed texture
changed from the prior 336,628 B WebP-only result to 67,211 B PNG, 80.0%
smaller. The five-sample mean is 45.9 KiB and median 15.7 KiB. These local
synthetic measurements are non-representative, not real provider integration
evidence or catalog averages.

Delivery remains one optimized original asset by default. The only future
variant candidate is one 320 px card thumbnail, and it remains disabled until
card bandwidth benefit justifies it. No eager transformation, DPR matrix or
arbitrary transformation string is added.

Using the synthetic mean only as an example, original storage estimates are
0.66/0.88/1.31 GiB for 15k/20k/30k assets. A 25% thumbnail cache estimate adds
to 0.82/1.09/1.64 GiB. Uploads and derived first-request transformations remain
separate rolling-30-day meters: 15/20/30 upload units and up to 15/20/30
thumbnail transformation units. Bandwidth is separate. The owner manually checks
70%, 80% and 90% Console thresholds.

Validation: lint, strict typecheck, repository formatting and build passed.
Domain 96/96 passed. Backend 37 public checks plus 2/2 browser checks passed.
Public-local 37/37 passed. Development E2E passed 27/27 including the
synthetic compression test. Production-preview E2E passed 26/26 with 1
intentional compression-test skip because source-module measurement is dev-only.

Remaining limitations:

- No real catalog product, Cloudinary upload/deletion or account setting change
  is added in 06.3.
- Provider-backed backup and restore verification remains mandatory before
  production.
- Actual Cloudinary storage, traffic and transformation usage are not known
  until the owner reviews Console usage.
- Component integration into Admin/Storefront remains Phase 07 work.

## Admin login page history finding

The current Git working tree has no change in
`src/pages/admin-login-page.tsx`. `git diff HEAD --` and `git status --short`
contain no login-page entry. History identifies commit `270373b`
(`feat: integrate Google admin login and protected routes`) as introducing the
page, and the stable Cloudinary checkpoint `d4d6deb` contains the tracked page
without a file diff. The reflog contains normal branch/checkout activity but no
recorded reflog action that identifies a discarded or overwritten login-page
working-tree edit. Git cannot establish whether an earlier transient edit
existed outside Git, so it does not support a claim that repository history
lost user work; no login-page restoration or overwrite was performed.

## Phase 06 final acceptance

Final validation passed on 2026-12-12:

- lint, strict typecheck, formatting and build passed;
- domain 96/96 passed;
- backend smoke 37 public checks plus 2/2 browser checks passed;
- public-local 37/37 passed;
- development E2E 27/27 passed;
- production-preview E2E 26/26 passed with one intentional skip of the
  source-module synthetic compression test, which runs only in development.

The detailed texture now selects 67,211 B PNG instead of 336,628 B WebP.
The revised synthetic Edge mean is 45.9 KiB and the median is 15.7 KiB.
URL validation rejects unexpected hosts, mismatched cloud names, ports,
unsafe paths, non-image formats and known transformation segments.

Provider-backed backup/restoration verification and owner review of real
Cloudinary account usage remain production prerequisites. No provider data or
setting was changed, and no actual Cloudinary asset operation occurred.

## Phase 07.1 resume and verification

The `feature/admin-dashboard` working tree resumed from checkpoint
`60f7e847c165e479fef86f05bd9c4f9920304556`. The existing implementation
already provided the reusable RTL admin shell, protected nested route outlet,
desktop sidebar with persisted collapse state, Radix mobile drawer, theme
switcher, logout, storefront link, theme-aware logos and honest pending
dashboard/section states. The required `/admin` and six nested section routes
were present.

Resumed implementation completed the remaining repository-quality gaps:

- formatted the Phase 07.1 admin layout and dashboard files;
- added development E2E coverage for the mobile drawer, desktop sidebar,
  collapse persistence, active navigation, required route headings and
  direct layout routes;
- preserved the development-only `/dev/admin-layout` preview and removed no
  authentication or authorization behavior.

Actual validation on 2026-12-12:

- `npm run lint`: passed;
- `npm run typecheck`: passed;
- `npm run format:check`: passed;
- `npm run build`: passed with the existing 500 KB main-bundle warning;
- `npm run test:domain`: 96/96 passed;
- `npm run test:backend`: 37 public checks passed plus 2/2 browser checks;
- `npm run test:public-local`: 37/37 passed;
- development `npm run test:e2e`: 28/28 passed;
- production-preview E2E: 26 passed and 2 intentionally skipped (the
  development-only admin layout preview and source-module compression test).

Git state remains non-committed on `feature/admin-dashboard`: modified
`src/app/app.tsx`, `src/components/shared/brand-logo.tsx`,
`src/pages/admin-page.tsx`, and `tests/frontend-foundation.spec.ts`; untracked
`src/app/admin-routes.tsx`, `src/components/admin/`, `src/pages/admin-dashboard-page.tsx`,
and `src/pages/dev-admin-layout.tsx`. No staged changes. No database reset,
real Cloudinary operation, deployment, GitHub push or completion commit was
performed.

Phase 07.1 readiness: complete for owner review. It is a layout/navigation
phase only; product/category CRUD and other Phase 07.2 work remain unauthorized
and unimplemented.

## Phase 07.1 local checkpoint

Owner-approved Phase 07.1 was closed after its existing working changes were
reviewed and formatted. The close verification build produced a 494.52 kB initial JavaScript chunk;
the prior 515.58 kB warning was removed by route-level lazy loading. Phase 10
should still inspect route chunks and product/storefront dependencies for
long-term bundle optimization without changing behavior.

Administrative route protection remains server-verified: anonymous callers
redirect to `/admin/login`, missing configuration and unauthorized identities
receive fail-closed statuses, and protected Convex operations continue to call
`requireAdmin`. The production admin shell and dashboard modules are lazy-loaded
in the SPA, so public storefront routes do not import them eagerly. The
development-only `/dev/admin-layout` and source-module compression tests remain
the two intentional production-preview skips.

## Phase 07.2 category management work

Implementation started only after the `1a395bb96b8255d7f9c929e7a065b1a3335feefb`
Phase 07.1 checkpoint. `/admin/categories` uses protected Convex data and the
existing category transactional writers. It does not create or delete products
and does not insert the virtual `offers` category.

The implementation includes protected list, save, delete, reorder and explicit
idempotent initialization operations. Initialization is owner-triggered and
creates only the six approved slugs. Deletion retains
`CATEGORY_REFERENCED` protection. Visibility uses the existing bounded category
synchronization and compact summary/permit writers.

No linked-development category rows were initialized. No database reset,
production data change, real product, Cloudinary operation, deployment or
GitHub push occurred in 07.2.

Before recovery, lint, strict typecheck, formatting and build passed.
The domain suite passed 100/100. Backend smoke passed 37 public checks and
2/2 browser checks; public-local passed 37/37. Development Playwright passed
28/28. Production-preview Playwright passed 26 and intentionally skipped 2
development-only checks.

Owner initialization procedure: sign in as the provisioned administrator,
open `/admin/categories`, and explicitly confirm «تهيئة الأقسام المعتمدة».
The mutation is idempotent and creates only perfumes, toys, stationery, gifts,
mens-bags and womens-bags. Do not use this procedure as a database reset and
do not initialize against production without a separate owner-approved
deployment and backup/restore check.

## Phase 07.2 local recovery checkpoint (2026-12-13)

The checkpoint after `1a395bb` preserves the protected category operations,
shared seeds, admin page and navigation, domain tests and documentation.
Recovery verification passed `npm run typecheck`, `npm run lint` and
`npm run test:domain` (100/100). No additional tests ran at commit time.

Phase 07.2 remains open. The admin categories refresh bug and public
category visibility bug remain unresolved. Further fixes await owner
approval. Phase 07.3 is not authorized.

## Phase 07.2 Fix 01 (2026-12-13, local checkpoint after c572462)

Internal navigation showed a placeholder because the initial pathname
selected the route element. After correcting routing, a saved draft still
masked subscription updates. `src/app/admin-routes.tsx` and `src/app/app.tsx`
now distinguish the preview explicitly. `src/pages/admin-categories-page.tsx`
keeps only edited fields and clears saved drafts unless newer edits exist.

Typecheck and lint passed. `tests/admin-category-refresh.spec.ts` reproduced
both issues and passed after the fixes with `tests/fixtures/admin-category-router.tsx`
and an in-memory Convex client. No linked data was changed. The owner
confirmed all six manual acceptance checks passed. Public category
visibility is the next approved fix.

## Phase 07.2 Fix 02 (2026-12-13, after 008b3e7)

The storefront used static seeds for both cards and direct routes.
`src/components/layout/public-layout.tsx` now shares one reactive
`categories.listPublic` result with `category-navigation.tsx` and
`src/pages/placeholder-pages.tsx`. `src/app/catalog-sections.ts` preserves
server order and prepends offers. Only the unconfigured backend preview
uses initial seeds. Connected loading and empty results never use seeds.

Typecheck and lint passed. `tests/public-category-visibility.spec.ts`
failed before and passed after the fix using `tests/fixtures/public-category-provider.tsx`
and the existing local Vite server. Four targeted publication checks passed.
No backend changes or linked writes.

## Phase 07.2 final acceptance (2026-12-13)

The owner approved Fix 01 (6/6) and Fix 02 (8/8), including reactive
admin updates, hide/show, hidden direct routes, ordering and virtual offers.
The local completion checkpoint follows `008b3e7`. The six initialized
categories were preserved. Backend tests used disposable local databases.

Lint, typecheck, formatting and build passed. Domain passed 100/100,
backend 37/37 plus 2/2 browser checks, and public-local 37/37. Development
E2E passed 30/30 including both regressions. A temporary Playwright
configuration used the existing localhost server and was removed.
Production preview passed 26 with four intentional development-only skips
(both source fixtures, synthetic compression and admin layout preview).
No outstanding 07.2 blockers. Phase 07.3 awaits separate owner approval.
