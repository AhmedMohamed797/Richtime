# Catalog performance and cost

Phase 04.4 tests the accepted public API at launch catalog size. It does not deploy to a hosted service, benchmark Cloudinary images, implement storefront screens or change the production schema.

**Decision:** propose a compact summary read model for owner review (option C), not implementation. The present indexes passed correctness and synchronization tests. Under the example journey below, the present model uses about 0.93 GiB at 5,000 visits and 1.82 GiB at 10,000 without cache benefit, against a 1 GB monthly team allowance. This is a capacity risk, not a measured production bill.

## Reproduction and units

Run `npm run test:performance` from the repository with the pinned dependencies and local Convex backend binary. The test has no cloud target option. It creates a fresh project and database, verifies two dynamically selected ports and a per-run challenge, then uses internal fixture mutations in batches of at most 32. No visitor can call the seeder. The driver reads back each inserted ID and checks its stored business fields against the independent generator. Initial inserts and public reads are sequential; there is no concurrent load generator. Real system IDs, creation times, timings and occasionally encoded byte lengths vary between runs.

- **Document JSON bytes:** UTF-8 `JSON.stringify` of each actual database document including system fields. The SDK's `getDocumentSize` provides a separate logical Convex value size. Neither is physical storage, an invoice, or a substitute for execution metrics. The mean is arithmetic and P95 is nearest rank.
- **Response bytes:** UTF-8 serialization of the returned DTO or pagination envelope including its cursor. This excludes HTTP headers, transport framing and compression. It does not measure the documents used to build the response.
- **Latency:** anonymous `ConvexHttpClient` round trips to the isolated loopback origin. First call and five sequential same-argument repeats are reported separately. The first call is not a process-cold or disk-cold test; five samples do not characterize tail latency. No inference about cloud latency or concurrent serving capacity follows.
- **Execution metrics:** the driver uses the local endpoint behind `convex logs --jsonl`, supplies a fresh `convex-request-id` on each HTTP call, and joins successful completions by request ID and function. `databaseReadDocuments` and `databaseReadBytes` are document accounting; `databaseIoReadBytes` and `databaseIoWriteBytes` are the separate database transfer meter. Never add both sets of bytes. `cachedResult` is a server flag, not a latency heuristic. The artifact records missing observations as unavailable. Category-read estimates come from the guards and their per-request cache, not from a table breakdown in the log. See [local deployments](https://docs.convex.dev/cli/local-deployments), [execution event semantics](https://docs.convex.dev/production/integrations/log-streams#function_execution-events), and the installed `src/cli/lib/generatedFunctionLogsApi.ts`.
- **Stable vs changing data:** expected product IDs come from insertion responses and fixture eligibility, not a second public listing. Ordered comparisons use database creation order. Continue through short or empty pages until `isDone`. Changed data is tested separately: independent page requests are not one frozen snapshot.

## Fixture

No PRNG is needed: fixture index `0..4999` fixes the category, name, description, gallery and options. A permuted category cycle mixes recent pages. Application timestamps are fixed. All media uses reserved `.invalid` URLs; thumbnail URLs are extra metadata on gallery images, not extra gallery entries. The separate settings row has one fictional banner and no real contacts.

| Category               | Products | Initially visible | Visible offers |
| ---------------------- | -------: | ----------------: | -------------: |
| perfumes               |    2,000 |             1,800 |            258 |
| toys                   |    1,150 |             1,050 |            150 |
| stationery             |      750 |               650 |             94 |
| gifts                  |      500 |               450 |             63 |
| mens-bags              |      350 |               300 |             43 |
| womens-bags (inactive) |      250 |                 0 |              0 |
| Total                  |    5,000 |             4,250 |            608 |

The fixture has 4,500 active products, 500 drafts, 715 offers before visibility filtering, 834 zero-stock products and 1,250 old prices. There are 1,667 Amazon and 1,000 Jumia fixture links. Galleries with 1/2/3/4/5/6 entries contain respectively 1,000/1,000/1,500/500/500/500 products: exactly 15,000 entries with 10,000 optional thumbnails. Descriptions span 78 to 4,997 code points; 385 have at least 4,900 and 38 of those also carry six images.

## Recorded run

Reference measurement: 2026-12-11 17:14 UTC, Windows x64, Node 24.20.0, i5-11300H with 8 logical processors available. SDK/CLI 1.51.2; the anonymous CLI state identified native build `precompiled-2026-11-30-e48d3c8` (`/version` returned `unknown`). The portable figures below are from `.convex/performance-results-0308670e-f4b3-4628-bffd-b9d7882250ff.json` only. There were 800 **visible** zero-stock products, 334 products with both marketplace links, and 4,662 products with at least one thumbnail.

Three fresh-deployment runs completed. All three reports recorded 84 public requests, 126 natural activation jobs in the scheduler ledger, and `temporaryStateRemoved: true`. The earliest run (17:06 UTC) captured only 124 of the 126 worker completions in the execution log; its partial worker I/O is not used here. Both the reference run and the post-cleanup run (17:29 UTC) matched all 126 completions.

### Document sizes

| Bytes per product        | Min | Median |     Mean |   P95 |    Max |    Total, all products |
| ------------------------ | --: | -----: | -------: | ----: | -----: | ---------------------: |
| UTF-8 JSON               | 868 |  2,406 | 3,071.76 | 9,488 | 10,901 | 15,358,786 (14.65 MiB) |
| SDK logical Convex value | 798 |  2,317 | 2,985.25 | 9,408 | 10,790 | 14,926,233 (14.23 MiB) |

| Gallery entries | Products | Median JSON B | Mean JSON B | P95 JSON B |
| --------------- | -------: | ------------: | ----------: | ---------: |
| 1               |    1,000 |       1,564.5 |    2,382.06 |      9,053 |
| 3               |    1,500 |         2,247 |    3,075.46 |      9,779 |
| 6               |      500 |         3,247 |    4,082.28 |     10,774 |

For description bands below 250 / 250-999 / 1,000-4,499 / 4,500-5,000 code points, whole-document JSON means were 1,809 / 2,224 / 3,863 / 9,785 B (1,094 / 2,434 / 1,087 / 385 products). Description text alone averaged 293 B in the shortest band vs 8,274 B in the longest. These are mixed galleries, not a controlled per-image storage experiment.

No physical per-index size or hosted storage bill was measured. The provider's limits page prices each ordinary index as another copy of the table. Applying that rule to the five **explicit ordinary product indexes** and SDK logical size gives an illustrative **74,631,165 B extra**, 89,557,398 B including product rows. This is not the native index layout; built-ins, other tables, historical/system data and the separate text index are not included.

### Public queries

One first request plus five repeats for each of 14 inputs: **84/84** correlated root query completions, 14 misses and 70 cache hits. Every repeated call reported zero DB I/O read bytes on this unchanged catalog. In these first requests only, `databaseReadBytes` and `databaseIoReadBytes` happened to agree; writes were zero. `+cat` is the estimated **additional** category visibility lookup count, not the category already fetched by slug. Milliseconds are local round trips; P95 is the largest of five repeats.

| Public query (requested size) | Primary access                  | Returned |  DTO B | Docs read | DB read/I/O B | +cat | First ms | Repeat median ms | Repeat P95 ms |
| ----------------------------- | ------------------------------- | -------: | -----: | --------: | ------------: | ---: | -------: | ---------------: | ------------: |
| categories.listPublic         | by_active_sort                  |        5 |    586 |         5 |         1,080 |    0 |    19.35 |             1.86 |          3.91 |
| categories.getBySlug          | by_slug                         |        1 |    114 |         1 |           214 |    0 |     8.62 |             3.10 |         16.12 |
| products.getBySlug            | by_slug                         |        1 |  1,786 |         2 |         2,551 |    1 |    18.06 |             2.85 |          6.59 |
| products.listRelated          | ID + by_category_published      |        4 |  1,348 |        10 |        32,177 |    1 |    20.54 |            10.88 |         20.67 |
| products.getByIds             | direct IDs                      |       18 |  5,971 |        25 |        56,994 |    5 |    24.73 |             3.18 |         16.62 |
| settings.getPublic            | by_key                          |        1 |    120 |         1 |           340 |    0 |    10.51 |             2.66 |          8.10 |
| products.listLatest (20)      | by_published                    |       20 |  7,143 |        25 |        59,674 |    5 |    19.47 |            15.18 |         17.53 |
| products.listOffers (20)      | by_offer_published              |       20 |  7,198 |        25 |        58,598 |    5 |    22.40 |             5.92 |         13.80 |
| products.listByCategory (20)  | by_slug + by_category_published |       20 |  7,323 |        21 |        57,159 |    0 |    30.50 |             3.50 |         16.51 |
| products.searchByName (20)    | search_name                     |       20 |  7,126 |        24 |        61,734 |    4 |    53.29 |             4.63 |         16.31 |
| products.listLatest (40)      | by_published                    |       40 | 13,740 |        45 |       121,584 |    5 |    35.82 |            15.82 |         16.95 |
| products.listOffers (40)      | by_offer_published              |       40 | 13,709 |        45 |       120,125 |    5 |    53.80 |             8.23 |         16.15 |
| products.listByCategory (40)  | by_slug + by_category_published |       40 | 13,961 |        41 |       122,798 |    0 |    48.18 |             3.91 |         15.34 |
| products.searchByName (40)    | search_name                     |       40 | 14,047 |        44 |       123,084 |    4 |    51.08 |            10.26 |         17.10 |

The 20-card latest page read 8.35 times its DTO size. Visibility adds one category read **per distinct category**, not one per product. A category listing reuses the slug lookup. Related reads the source and up to eight candidates before returning four; favorites reads all 20 distinct test IDs, including two withheld products. Detail had three gallery images and a near-median document size. Search additionally uses the text index; the local search meter did not give a positive index size. These are first-page inputs, not a distribution of real shopping journeys.

### Cursor correctness

| Stable traversal        | Eligible IDs | Pages at 20 | Pages at 40 |
| ----------------------- | -----------: | ----------: | ----------: |
| Latest                  |        4,250 |         213 |         107 |
| Offers                  |          608 |          31 |          16 |
| Perfumes                |        1,800 |          91 |          46 |
| Toys                    |        1,050 |          53 |          27 |
| Stationery              |          650 |          33 |          17 |
| Gifts                   |          450 |          23 |          12 |
| Men's bags              |          300 |          16 |           8 |
| Women's bags (inactive) |            0 |           1 |           1 |
| Exact search cohort     |           73 |           4 |           2 |

All ordinary traversals matched the independent IDs **in descending creation order** without missing or duplicate products; the search cohort matched by membership in relevance order. Cursors advanced to `isDone`; exact multiples can require an empty **terminal** page. All 25 invalid-input cases were rejected. The catalog functions contain no `.collect()` calls. Ordinary forward listing pages showed no split recommendation; receiving a `splitCursor` alone did not mean the page had split.

A separate reactive-range replay requested 20 with an explicit end cursor spanning 120 rows. The engine returned all 120, `isDone: false`, `pageStatus: SplitRecommended` and a split cursor. Thus 40 is a **requested page-size bound**, not a universal response-size bound; the configured 64-row option was not a hard result cap on this replay. The 1 MiB threshold was not reached, so this does not establish ordinary-query byte-limit behavior. Use the official paginated client and preserve the split metadata. The ordinary and search pagination budgets are not interchangeable.

### Publication stress

Only the disposable backend received fault/hold helpers. A hold cancels precisely the new, still-pending job for the target in its creating transaction; it does not replace the real `catalog.syncCategory`. Audit pages follow the same stable category index and separately verify every product ID and flag. Counts below use the actual scheduled-job ledger, not `ceil(2000/16)`.

| Case on 2,000 perfumes       | Actual work                                                                                             |                                      Local wall time | Settled outcome                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------: | --------------------------------------------------------------------- |
| Deactivate with interruption | 2 manual + 124 successful scheduled batches; 2 held continuations                                       |                              5.681 s including holds | Hidden immediately; durable cursor resumed; 0 published               |
| Reverse a partial activation | 2 manual activation steps before reversal; 127 successful scheduled deliveries afterward, one redundant |               4.019 s from reversal including probes | Old and new queued jobs both succeeded; 0 published                   |
| Normal activation            | 126 successful scheduled batches, no holds or manual steps                                              | 5.882 s including probes; **5.717 s scheduler span** | 1,799 published; one intentionally invalid legacy row remained hidden |

The expected audit comprised 125 pages of 16 products and an empty terminal page; peak logical product bytes per audit page were **59,135 B** against the configured 524,288 B budget. Full natural activation was bracketed by two identifiable log events: **126/126** scheduler completions matched the ledger, **4,051 document reads**, **11,384,162 B I/O read**, **6,194,529 B I/O written**, **18,494 index rows written**. This is more than the size of one product scan because transactions also read and write other records; the log is not a per-table breakdown. Across observed scheduled workers the maxima were 33 document reads and 16 document writes per execution, not 33 product candidates per page.

The public probes covered all catalog paths plus `health.ping`. Neither stale `isPublished: true` nor a corrupt negative-price product bypassed visibility. During activation a moved-in product with a true flag stayed hidden until settlement; products moved out to an active settled category were visible. The natural run observed **63** same-transaction hidden snapshots with a true stored probe flag. A deliberately interrupted cursor remained stationary until resumed. No recovery from data loss is implied: these are job interruptions, not disk-failure or backup tests.

During a transition, the latest query returned an **empty nonterminal page**. Continuing returned 13 visible products on the next request. After reactivation, reusing the old cursor traversed the expected 4,248-item tail in 107 pages; the newly eligible product behind that cursor was found on the first page of a fresh listing. This intentionally disproves snapshot semantics across independent requests on changing data.

### Arabic search

24 deterministic relevance cases ran at **both** sizes; 21/24 had complete expected membership at each size. The artifact includes expected membership, ranks, first five fixture indices and recall. Alef variants, diacritics and tatweel each returned the same 5/5; the short Arabic prefix returned 1/1, mixed-case English 2/2, the numeric identifier 1/1, and all five active-category scopes returned their single expected ID. Blank, no-match, scoped nonmatch, draft and inactive-parent controls returned none.

- `لجينار VELQUIN`: fixture 1 with both terms ranked first; fixtures 3 and 4, with one term each, followed. This is not strict AND search.
- Exact token `طيفمارا`: 73/73 across 4 or 2 pages; `هدية`: 409/409. The first five of the cohort were all judged relevant.
- The 58-byte Arabic token `المستحضراتالتجميليةالطويلةجدا` and its shorter prefix `المستحضرات` each returned **0/1**. Losing the indexed long term also loses prefix recall. The [tokenizer constant](https://github.com/get-convex/convex-backend/blob/main/crates/search/src/constants.rs) and the installed search guide describe a length filter; text length in Arabic is not UTF-8 byte length.
- Broad `عطر`: **1,024/1,635** relevant products (62.6% recall) at both sizes, then `isDone` after 52 or 26 pages; top five were relevant. The engine's candidate limit mattered even with pagination. Do not promise exhaustive broad name search, force full-table fallback, or infer quality on a real catalog from this corpus.

## Provider limits

Verified on 2026-12-11 against [official pricing data](https://www.convex.dev/pricing/pricing.json) (provider date: 2026-12-09), [pricing](https://www.convex.dev/pricing), [limits](https://docs.convex.dev/production/state/limits) and the [pricing FAQ](https://www.convex.dev/pricing/faq). These are current published allowances, not measured usage or a commercial-use decision.

| Free resource                             |                   Team allowance |
| ----------------------------------------- | -------------------------------: |
| Database I/O                              |                       1 GB/month |
| Data egress                               | 1 GB/month, separate from DB I/O |
| Function calls                            |                  1,000,000/month |
| Database storage (rows and indexes)       |                           0.5 GB |
| Text/vector index storage; search queries |     0.5 GB; 3,000 query-GB/month |
| Convex files/backups; action compute      |          1 GB; 20 GB-hours/month |

Free has hard caps, not an availability guarantee. Starter has a zero base fee **and metered overages**; switching or enabling billing is not authorized. Hosted development and production share the team allowance, including other projects/regions. This local database and these local function calls do not spend that allowance. The prior handoff recorded per-transaction limits (16 MiB read/written, 32,000 documents scanned, 16,000 written), not measured monthly consumption. The [current implementation](https://github.com/convex/convex-backend/blob/6e1bab19bb1fe1729b4d1d849e11fa71a95a7d61/crates/model/src/usage_limits/types.rs) uses 2^30 bytes per displayed GB of database I/O/egress; this report labels binary conversions GiB.

[Cached queries](https://docs.convex.dev/realtime#automatic-caching) avoid database bandwidth but explicit calls still count, as do scheduled functions and subscription updates. [Search query-GB](https://docs.convex.dev/search/text-search#costs) counts the full search index per execution, regardless of matches, and is not ordinary document read I/O. Image delivery from Cloudinary will have its own storage, transformation and delivery constraints; the fixture contains metadata only. The client domain, actual traffic, live wire overhead, team consumption, provider terms and [commercial eligibility](https://www.convex.dev/legal/documents/tos.html) still need production review. Do not turn on billing to accommodate a projection.

## Illustrative monthly traffic

**Inputs, not analytics:** per visit, 1 navigation and 1 settings query; 2 first listing pages of 20 (1 latest, 0.75 category, 0.25 offers); 0.75 category-detail lookups; 1.5 product details and 1.5 related lookups; 0.25 submitted searches and 0.1 favorites requests of 20 IDs. Applying the uncached counters above gives **8.1 public calls, 191,998.15 DB I/O B and 22,305.85 decoded DTO B per visit**. Assume no retries, no additional reactive updates, and no other hosted team traffic. Typeahead on every keystroke, longer galleries/descriptions, deeper pages, more browsing or heavier writes change this estimate.

Fixed admin assumption: 100 edits at the observed near-median product-edit I/O (4,827 B read + 2,799 B written); two category saves (322 + 345 B each) and two complete 126-job synchronizations. Both toggle directions are modeled using the **one measured natural activation**, not claimed to have identical actual costs. Fixed total: **354 calls, 35,921,316 B/month**. Initial population, admin browsing, Auth and Cloudinary operations are not part of this steady-state month. If a different native build does not report a meter, the script labels a full-candidate JSON proxy or `null` instead of treating DTO bytes as database usage.

| Visits/month | Calls incl. admin | DB I/O GiB, 0% cache | DB I/O GiB, hypothetical 50% cache | Public DTO egress proxy GiB | Searches/month |
| -----------: | ----------------: | -------------------: | ---------------------------------: | --------------------------: | -------------: |
|        1,000 |             8,454 |               0.2123 |                             0.1229 |                      0.0208 |            250 |
|        5,000 |            40,854 |               0.9275 |                             0.4805 |                      0.1039 |          1,250 |
|       10,000 |            81,354 |               1.8216 |                             0.9275 |                      0.2077 |          2,500 |
|       25,000 |           202,854 |               4.5038 |                             2.2686 |                      0.5193 |          6,250 |

Formula: `fixedAdminIO + visits * publicIOPerVisit * (1 - assumedPublicCacheRate)`. The 50% scenario only discounts public DB I/O; calls, delivery and admin load are unchanged. DTO egress is an application-level proxy, **not measured billed egress**. The no-cache model reaches the published team I/O allowance at roughly 5,405 visits under these inputs; it is not a supported traffic threshold. Calls stay below the published cap in all four cases. At 25,000 visits even the hypothetical cache case exceeds DB I/O before other team usage.

Local `textIndexQueryBytes` for the positive search was **0** despite nonempty results; actual hosted search-index size is unknown. For sensitivity only, if this single index occupied the **entire** 0.5 GB Free search-storage allowance, the four public search workloads would use 125 / 625 / 1,250 / 3,125 query-GB (plus a small modeled admin-write component, 0.00023). This is not a measured index size or an estimate that this catalog will fill it. A smaller index scales this component down proportionally. Storage and search units are separate from the 1 GB DB I/O allowance.

## Recommendation and gates

**C: submit a compact product-summary model for separate owner review.** Listings and related reads together account for about 86% of the modeled uncached public I/O. Reducing only DTO fields would not reduce those full-document reads. The current design remains a valid, simpler baseline for lighter traffic. No production code, schema or index was changed in 04.4.

An approved prototype would compare the same 20/40 queries, edit costs, search fidelity and transition tests against this baseline, not assume a saving. It would need transactional updates for summaries, previews and publication on edits/moves, stable ordering and IDs, bounded backfill, a parity check before switching reads, and a rollback path. Extra rows/indexes increase storage and write I/O; category visibility, zero-stock link suppression and image ownership must not regress. This proposal neither changes the search algorithm nor solves the long-token and broad-query limits. Get the owner's traffic expectations and separate schema approval before any migration. Confirm commercial eligibility, free quotas and image costs before production.

## Regression and isolation

All eight required commands passed at the 04.3 checkpoint and after 04.4: `npm run lint`, `typecheck`, `format:check`, `build`, `test:domain` (37/37), `test:backend` (2/2), `test:public-local` and `test:e2e` (24/24 on Edge production preview). No requested gate was skipped or blocked. The backend suite included anonymous rejection of all five internal mutations. The fixture seeder was also rejected over the benchmark's anonymous client. No public seed endpoint or production bundle import was added.

Two transient failures are worth reproducing correctly. Initially ESLint traversed `test-results` while Playwright replaced it; serializing those operations passed. A later public-local run passed its assertions but exited with `EPERM` deleting its own Windows directory. Only that verified directory was recovered; both runners now use guarded asynchronous removal with bounded retries, and both passed again. The six run-owned temporary project directories (three public-local, three performance) were individually confirmed absent. The three ignored performance JSON reports are intentionally retained. No other process was stopped. Read-only CLI checks of `categories`, `products` and `siteSettings` on the original anonymous `127.0.0.1:3210` found all three empty before and after.

Frontend source, logos, routes and dependencies have no diff from the 04.3 checkpoint. Compared full-page Edge PNGs of the home page at 390x844, 768x900 and 1440x900 in light and dark with Cairo loaded, decoded images and reduced motion. Five matched immediately, and repeated 1440-dark captures reproduced the exact sixth baseline digest as well as a second digest. A same-build pixel comparison localized all 1,919 differing pixels to the transformed dark footer logo, not layout or text. Byte-identical screenshots on every Edge run are not guaranteed. Nor are the bundles identical: the final Vite build reported CSS 45.75 kB (9.43 kB gzip) vs 44.04 kB (9.18 kB gzip) at the checkpoint; its JS size remained 463.75 kB. No UI change was made to force the snapshots or bundle hashes to match.
