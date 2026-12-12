# Catalog performance and cost

Phase 04.4 measured the accepted public API at launch catalog size. Phase 04.5 compared it with a disposable compact read model. Those phases did not change the application schema. Phase 04.5B integrates the approved model locally; its separate [integrated measurements](#045b-integrated-measurements) use the real migration and application code. No hosted deployment, media fetch or storefront integration.

**04.5 prototype evidence, not the integrated result:** the eight cold 20/40-item pages used 71.63% fewer read bytes together; six met the proposed 70% target individually. At 10,000 visits the no-cache estimate fell from 1.822 to 0.595 GiB/month. Even the prototype exceeded the Free I/O allowance at 25,000 visits without cache benefit. See the historical [paired evidence and decision](#045-compact-read-model). The sections preceding it describe the original 04.4 baseline.

## Reproduction and units

The 04.4 standalone command is reproducible from `3b97c1c`; the 04.5 prototype command is reproducible from `71674a0`. In the integrated working tree `npm run test:performance` runs the new paired comparison. These tests have no cloud target option. Each arm creates a fresh project and database, verifies two dynamically selected ports and a per-run challenge, then uses internal fixture mutations in batches of at most 32. No visitor can call the seeder. The driver reads back each inserted ID and checks its stored business fields against the independent generator. Initial inserts and public reads are sequential; there is no concurrent load generator. Real system IDs, creation times, timings and occasionally encoded byte lengths vary between runs.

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

On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Starter and Professional are optional. Do not upgrade or enable billing without explicit owner approval. Monitor team usage in the Dashboard, especially database I/O and function calls. Optimize reads and subscription lifetimes before approaching caps. Recheck the [official limits](https://docs.convex.dev/production/state/limits) before launch.

Verified on 2026-12-11 against [official pricing data](https://www.convex.dev/pricing/pricing.json) (provider date: 2026-12-09), [pricing](https://www.convex.dev/pricing), [limits](https://docs.convex.dev/production/state/limits) and the [pricing FAQ](https://www.convex.dev/pricing/faq). These figures are dated planning inputs.

| Free resource                             |                   Team allowance |
| ----------------------------------------- | -------------------------------: |
| Database I/O                              |                       1 GB/month |
| Data egress                               | 1 GB/month, separate from DB I/O |
| Function calls                            |                  1,000,000/month |
| Database storage (rows and indexes)       |                           0.5 GB |
| Text/vector index storage; search queries |     0.5 GB; 3,000 query-GB/month |
| Convex files/backups; action compute      |          1 GB; 20 GB-hours/month |

Free has hard caps, not an availability guarantee. Starter has a zero base fee **and metered overages**; switching or enabling billing is not authorized. Hosted development and production share the team allowance, including other projects/regions. This local database and these local function calls do not spend that allowance. The prior handoff recorded per-transaction limits (16 MiB read/written, 32,000 documents scanned, 16,000 written), not measured monthly consumption. The [current implementation](https://github.com/convex/convex-backend/blob/6e1bab19bb1fe1729b4d1d849e11fa71a95a7d61/crates/model/src/usage_limits/types.rs) uses 2^30 bytes per displayed GB of database I/O/egress; this report labels binary conversions GiB.

[Cached queries](https://docs.convex.dev/realtime#automatic-caching) avoid database bandwidth but explicit calls still count, as do scheduled functions and subscription updates. [Search query-GB](https://docs.convex.dev/search/text-search#costs) counts the full search index per execution, regardless of matches, and is not ordinary document read I/O. Image delivery from Cloudinary will have its own storage, transformation and delivery constraints; the fixture contains metadata only. The client domain, actual traffic, live wire overhead, team consumption and [provider terms](https://www.convex.dev/legal/documents/tos.html) still need production review. Do not turn on billing to accommodate a projection.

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

## 04.4 recommendation and gates

**C: submit a compact product-summary model for separate owner review.** Listings and related reads together account for about 86% of the modeled uncached public I/O. Reducing only DTO fields would not reduce those full-document reads. The current design remains a valid, simpler baseline for lighter traffic. No production code, schema or index was changed in 04.4.

An approved prototype would compare the same 20/40 queries, edit costs, search fidelity and transition tests against this baseline, not assume a saving. It would need transactional updates for summaries, previews and publication on edits/moves, stable ordering and IDs, bounded backfill, a parity check before switching reads, and a rollback path. Extra rows/indexes increase storage and write I/O; category visibility, zero-stock link suppression and image ownership must not regress. This proposal neither changes the search algorithm nor solves the long-token and broad-query limits. Get the owner's traffic expectations and separate schema approval before any migration. Recheck free quotas and image costs before production.

## Regression and isolation

All eight required commands passed at the 04.3 checkpoint and after 04.4: `npm run lint`, `typecheck`, `format:check`, `build`, `test:domain` (37/37), `test:backend` (2/2), `test:public-local` and `test:e2e` (24/24 on Edge production preview). No requested gate was skipped or blocked. The backend suite included anonymous rejection of all five internal mutations. The fixture seeder was also rejected over the benchmark's anonymous client. No public seed endpoint or production bundle import was added.

Two transient failures are worth reproducing correctly. Initially ESLint traversed `test-results` while Playwright replaced it; serializing those operations passed. A later public-local run passed its assertions but exited with `EPERM` deleting its own Windows directory. Only that verified directory was recovered; both runners now use guarded asynchronous removal with bounded retries, and both passed again. The six run-owned temporary project directories (three public-local, three performance) were individually confirmed absent. The three ignored performance JSON reports are intentionally retained. No other process was stopped. Read-only CLI checks of `categories`, `products` and `siteSettings` on the original anonymous `127.0.0.1:3210` found all three empty before and after.

Frontend source, logos, routes and dependencies have no diff from the 04.3 checkpoint. Compared full-page Edge PNGs of the home page at 390x844, 768x900 and 1440x900 in light and dark with Cairo loaded, decoded images and reduced motion. Five matched immediately, and repeated 1440-dark captures reproduced the exact sixth baseline digest as well as a second digest. A same-build pixel comparison localized all 1,919 differing pixels to the transformed dark footer logo, not layout or text. Byte-identical screenshots on every Edge run are not guaranteed. Nor are the bundles identical: the final Vite build reported CSS 45.75 kB (9.43 kB gzip) vs 44.04 kB (9.18 kB gzip) at the checkpoint; its JS size remained 463.75 kB. No UI change was made to force the snapshots or bundle hashes to match.

## 04.5 compact read model

**Experiment.** `npm run test:performance:compact` ran the baseline and then option C in two new, identity-checked anonymous loopback databases. Pair `1c15e914-4868-4c89-a10b-b80201c3a7e6`, 2026-12-11 18:30/18:34 UTC, Node 24.20.0, Convex 1.51.2, native `precompiled-2026-11-30-e48d3c8`. Both ran the same deterministic fixture (5,000 products, 15,000 gallery entries, 4,250 eligible, 608 visible offers), same request arguments by fixture identity, creation sequence and edit target (`fixture-3287`). Real IDs and opaque cursors belong to each database. Three ignored `.convex/summary-<pair>-{baseline,compact,comparison}.json` files hold the evidence. `npm run test:performance:compact -- --resume <pair>` revalidates the reports against source fingerprints without rerunning completed arms.

**What changed in the prototype.** `products` remains authoritative, including for detail and the category worker. Each product has one stable `productSummaries` row: original product/category IDs, original `_creationTime`, publication/search keys, name, slug, prices, offer, availability and primary public thumbnail/alt. No description, stock count, links, colors, gallery or asset ownership data. Ordinary indexes sort by canonical creation time and product ID, not by when a summary was written. No favorite lists are stored on the server.

All copied product writers, including the raw fixture and scheduled workers, synchronize in the source mutation's transaction. An eligible card has a small `publicationGrants` row binding the product ID, summary ID and SHA-256 digest of its projection. A changed card revokes the old grant; draft, invalid or deleted sources cannot retain a usable grant. Unchanged valid card fields need no derived rewrite. Before returning fields, a public read checks the live binding, digest and an active, settled, non-reserved category **in the same read snapshot**. Related and favorites look up a grant by product ID. No listing/related/favorites path fetches a full product as a guard. A stale candidate may consume a cursor position, but cannot authorize itself.

### Measured reads and latency

First-page **cache misses**, not disk-cold starts. Native `databaseIoReadBytes` and `databaseReadBytes` agreed on all 14 first inputs; public writes were zero. On each arm 84/84 root query completions matched the HTTP request IDs, including 70 repeat hits with zero database read I/O. Times below are loopback round trips; `A/C` means baseline/compact. Repeat median uses five calls. Reduction is calculated on bytes, not on document count or DTO size.

| Query                           | A read B | C read B |  Saved | Docs A/C | First ms A/C | Repeat median ms A/C |
| ------------------------------- | -------: | -------: | -----: | -------: | -----------: | -------------------: |
| Latest 20                       |   59,674 |   17,691 | 70.35% |    25/45 |    50.2/58.3 |              5.3/5.4 |
| Latest 40                       |  121,584 |   34,563 | 71.57% |    45/85 |   101.5/95.7 |              6.1/6.2 |
| Category 20                     |   57,159 |   17,795 | 68.87% |    21/41 |    37.0/47.6 |              7.0/6.1 |
| Category 40                     |  122,798 |   35,306 | 71.25% |    41/81 |    49.2/85.8 |              9.0/9.7 |
| Offers 20                       |   58,598 |   17,783 | 69.65% |    25/45 |    43.8/49.1 |             6.4/15.9 |
| Offers 40                       |  120,125 |   34,601 | 71.20% |    45/85 |    52.9/82.9 |              8.8/7.0 |
| Search 20                       |   61,734 |   16,131 | 73.87% |    24/44 |  256.9/106.2 |              9.8/8.5 |
| Search 40                       |  123,084 |   31,763 | 74.19% |    44/84 |   97.4/121.3 |              7.6/9.1 |
| Related, 4 returned             |   32,177 |    7,854 | 75.59% |    10/18 |    32.1/46.9 |              4.9/5.9 |
| Favorites, 20 IDs / 18 returned |   56,994 |   15,852 | 72.19% |    25/41 |    47.4/71.6 |             11.5/7.0 |
| Detail control                  |    2,551 |    2,551 |     0% |      2/2 |    38.7/25.8 |             6.8/11.0 |

One each of the eight paginated inputs: **724,756 to 205,633 B (71.63%)**. Excluding search, the six ordinary listing inputs saved **70.79%** together. The 20-item category and offers pages individually missed 70%; it is a proposed target, not a floor for every page. The control queries for navigation, category detail and settings stayed at 1,080 / 214 / 340 B. Extra grant lookups explain why more documents can cost fewer bytes; fewer bytes did not consistently mean lower latency. A single local miss per input is not a cloud or concurrency benchmark.

### Storage and write cost

Actual SDK logical sizes include system fields; JSON is a separate serialization. All source documents remained in the compact database.

| Row type           |  Rows | Median / mean / P95 logical B | Logical total B | JSON total B (compact arm) |
| ------------------ | ----: | ----------------------------: | --------------: | -------------------------: |
| Product, both arms | 5,000 |      2,317 / 2,985.25 / 9,408 |      14,926,233 |                 15,358,786 |
| Summary, extra     | 5,000 |            553 / 549.20 / 591 |       2,746,012 |                  3,077,301 |
| Grant, extra       | 4,250 |               204 / 204 / 204 |         867,000 |                    963,589 |

Derived **rows** add **3,613,012 logical B** (3.45 MiB). The prototype keeps every old index, and adds four ordinary summary indexes, a summary name search index and one ordinary grant index. Applying the provider's [ordinary-index storage rule](https://docs.convex.dev/production/state/limits#database) gives **15,464,060 B extra** for derived rows and explicit ordinary indexes (`5 * 2,746,012 + 2 * 867,000`, or 14.75 MiB). This is an **estimate**, not measured physical storage. Together with the existing product rows and their five explicit ordinary indexes the proxy is 105,021,458 B; it excludes built-ins, other tables, system/history and both text indexes. The duplicate text index consumes separate search storage. No assumed savings from retiring any original index.

**Native mutation counters**, exact request IDs, not multiplied document sizes. Each arm ran 20 matched successful create/edit/move/disable/reenable/repair/delete operations; fixture preparation, security probes and cleanup are excluded. The near-median one-piastre edit used in the traffic model was measured separately.

| Operation                       |          Read B A/C |         Write B A/C | Index rows written A/C |
| ------------------------------- | ------------------: | ------------------: | ---------------------: |
| Create                          |         163 / 1,424 |       1,344 / 2,595 |                 7 / 16 |
| Description/colors only         |       1,905 / 3,572 |       1,350 / 1,350 |                  7 / 7 |
| Price and old price             |       1,917 / 4,238 |       1,368 / 2,637 |                 7 / 19 |
| Primary image change            |       1,953 / 4,310 |       1,368 / 2,602 |                 7 / 19 |
| Move to another active category |       1,919 / 4,222 |       1,350 / 2,601 |                 9 / 22 |
| Disable                         |       1,917 / 4,220 |       1,350 / 2,245 |                10 / 22 |
| Delete                          |         877 / 2,303 |               0 / 0 |                 7 / 16 |
| All 20 matched operations       | **35,809 / 75,961** | **25,776 / 43,885** |          **159 / 345** |
| Separate near-median price edit |       4,827 / 8,856 |       2,799 / 4,185 |                 7 / 19 |

An unchanged save, a private image-width edit and a detail-only edit kept the exact same derived records. Changing stock between two positive values also avoided derived writes; crossing zero did not. Delete recorded one vs three document writes despite zero transfer-write bytes in this local meter. Index rows are **counts**, not bytes. The [provider implementation](https://github.com/get-convex/convex-backend/blob/6e1bab19bb1fe1729b4d1d849e11fa71a95a7d61/crates/database/src/committer.rs#L1324-L1414) accounts document and eligible index-key bytes; do not add another full document per index to measured write I/O.

**Largest-category synchronization.** An unmodified toggle of 2,000 perfumes took **126 scheduled jobs on each arm** including the terminal page. Both runs matched all 126 completions to their scheduler ledgers. Original/compact: **4,051 / 9,448 document reads; 11,384,162 / 18,633,235 I/O B read; 6,194,529 / 8,660,706 I/O B written; 18,494 / 40,079 index rows written**. Total worker I/O increased 55.27%. Scheduler span was **12.45 / 23.90 s** with probes. The category-save transaction itself used 322 B read and 345 B written in both. Keep the bounded 16-product workers; a grant does not eliminate the need for the live category gate while batches run.

### Correctness and publication

- All 16 ordinary traversals (latest, offers and six categories at 20/40) matched fixture membership, canonical order and page boundaries across arms. Latest returned exactly 4,250 IDs on 213/107 pages. All 25 bad inputs were rejected by each arm. A 120-row `endCursor` range still reported `SplitRecommended` for a request of 20. Cards and their product IDs were unchanged; encoded cursor lengths were not (232 vs 318 bytes on the wide replay).
- The held transition produced an empty **nonterminal** page, then 13 visible cards. After settlement the old cursor within each model yielded the expected 4,248-item tail; a fresh listing recovered the witness. Deactivation with interruption, reversal with an older queued worker, and natural activation each checked all 2,000 category IDs against anonymous favorites, not just stored flags. Both arms settled at 0 / 0 / 1,799 published. During natural activation 99 / 258 sampled snapshots had a true raw probe flag while both detail **and** card remained hidden. Independent requests are not a frozen snapshot.
- The matched CRUD suite reached **22 baseline / 52 compact public checkpoints** across all seven product endpoints. Whole DTO checks included update/clear of prices, inventory, old price, offer, primary thumbnail/fallback and alt, search renames, category moves, stable favorites order, deletion, and zero-stock detail link suppression. The compact arm denied **15 stale-summary replay variants**, including a genuine same-ID orphan and an old payload borrowing the current grant. Pending/inactive parents with otherwise valid grants were hidden. Reverse-order physical reconstruction preserved canonical listing order. A forced exception after staging a real source write and grant revocation rolled both back. Five / eleven internal mutation calls in this suite were rejected anonymously; the seeder and compact-only records query were also inaccessible.
- Same normalized-name Convex search, no new service. All **48** case/size comparisons (24 cases at both sizes) had identical ordered fixture-ID digests. This preserves the limitations: relevance-ranked OR, not strict AND; the 58-byte Arabic token and shorter prefix both returned 0/1; broad `عطر` stopped at 1,024/1,635. The exact cohort returned 73/73. The engine's search pagination budgets differ from ordinary index budgets. Equal ranks on this fixture do not establish ranking on future real names or after an unordered backfill.

### Monthly estimate and decision

Rechecked 2026-12-11: [pricing data](https://www.convex.dev/pricing/pricing.json) dated 2026-12-09, [limits](https://docs.convex.dev/production/state/limits), [usage implementation](https://github.com/convex/convex-backend/blob/6e1bab19bb1fe1729b4d1d849e11fa71a95a7d61/crates/model/src/usage_limits/types.rs#L118-L199). **Free's team-wide "1 GB/month" DB I/O is 1,073,741,824 B = 1 GiB = 1.073741824 decimal GB**, reads plus writes. Egress is separate. Local measurements do not spend hosted quota. Only native `databaseIoReadBytes + databaseIoWriteBytes` feed this comparison. Local `textIndexQueryBytes: 0` does not price hosted search; an executed search counts the index it uses, not both indexes or just the returned cards. During natural activation `textIndexWriteQueryBytes` doubled from 119,655 to 239,310 with both indexes present.

Same [illustrative journey](#illustrative-monthly-traffic): 8.1 public calls/visit, **191,998.15 / 58,288.95 uncached DB I/O B per visit** (69.64% less). Admin: 100 actual-price-edit equivalents plus two category saves and two full activation-cost equivalents, **35,921,316 / 55,893,316 B/month** (354 calls). The two toggle directions are not claimed to have identical actual cost. Formula: `fixed admin + visits * cold public bytes * (1 - assumed public cache rate)`. The 50% scenario discounts public I/O only. These are estimates, not measured traffic or a hosted bill.

| Visits/month | A no-cache GB / GiB | C no-cache GB / GiB | A / C GiB at hypothetical 50% cache |
| -----------: | ------------------: | ------------------: | ----------------------------------: |
|        1,000 |     0.2279 / 0.2123 |     0.1142 / 0.1063 |                     0.1229 / 0.0792 |
|        5,000 |     0.9959 / 0.9275 |     0.3473 / 0.3235 |                     0.4805 / 0.1878 |
|       10,000 |     1.9559 / 1.8216 |     0.6388 / 0.5949 |                     0.9275 / 0.3235 |
|       25,000 |     4.8359 / 4.5038 |     1.5131 / 1.4092 |                     2.2686 / 0.7306 |

**Recommend C for public cards, retaining authoritative product details.** It moves the modeled no-cache crossover from about 5,405 to 17,462 visits/month without changing the public DTO. That justifies the extra writes for this read-heavy journey, not a guarantee at a given traffic level. Production cache hit rate, other hosted team usage, search storage and photo delivery remain unknown. Billing stays off.

**Before a separate migration:** make the transactional write boundary mandatory for every writer. It is application code, not a database trigger: a privileged dashboard edit/import that bypasses it, or restoring an old source/grant/summary combination while serving, cannot be detected from a summary alone. Block out-of-band writes or suspend public reads during maintenance. Require a bounded, restartable backfill in canonical order; audit one-to-one bindings, grants, visibility and ordered parity before switching. Version/restart active paginations rather than reusing cross-index cursors. Keep the baseline functions/indexes available for rollback; test restore and reconciliation before reopening reads. None of that cutover was performed. If the write boundary cannot be enforced, retain the current architecture.

## 04.5B integrated measurements

The source arm uses the actual Git blobs from `71674a0cbda9a7125c82adb7cfd4f5dd45319c2a`. The integrated arm uses the working application's `convex/` and `shared/`, not the prototype installer. Source and workload fingerprints are recorded separately. The common fixture contains 5,000 raw products and 15,000 fictional gallery entries. The integrated backend starts with zero summaries, grants or control records; its real internal migration must produce and verify those rows before any catalog result is served. The preserved development database does not participate. See the [operator runbook](DATABASE.md#migration-and-recovery).

**Result: 724,756 to 224,737 B across the eight first pages, a 68.99% reduction.** This is **not** the prototype's 71.63% and is **below** the proposed aggregate 70% target. Only the two search pages reached 70% individually. The six non-search pages together saved 68.13%. The owner accepted this result and the additional write overhead for 04.5B; the duplicate-permit and maintenance checks stay enabled.

`npm run test:performance` completed pair `2c7dfbac-14da-4103-bd23-bd52dc9f0b10` on 2026-12-11 at 19:42/19:48 UTC, Node 24.20.0, SDK 1.51.2 and cached native release `precompiled-2026-11-30-e48d3c8`. Each arm correlated 84/84 requests: 14 misses and 70 repeat hits with zero DB read I/O. These are native `databaseIoReadBytes` on loopback, not DTO sizes, disk-cold starts, multiclient latency or hosted billing.

| Query    | Before 20 (B) | Integrated 20 (B) |  Saved | Before 40 (B) | Integrated 40 (B) |  Saved |
| -------- | ------------: | ----------------: | -----: | ------------: | ----------------: | -----: |
| Latest   |        59,674 |            19,309 | 67.64% |       121,584 |            37,721 | 68.98% |
| Category |        57,159 |            19,413 | 66.04% |       122,798 |            38,464 | 68.68% |
| Offers   |        58,598 |            19,401 | 66.89% |       120,125 |            37,759 | 68.57% |
| Search   |        61,734 |            17,749 | 71.25% |       123,084 |            34,921 | 71.63% |

Related: 32,177 to 8,471 B (73.67% saved); favorites: 56,994 to 15,930 B (72.05%). Detail: 2,553 to 2,631 B, still reading the original product and category. Navigation, category detail and settings also each gained 78 B. The 19,104 B gap from the prototype is consistent with 78 B per serving-state check plus 77 B per card across these 240 candidates. Listings now look up a grant **by product** and test for ambiguity instead of simply fetching a grant by the ID on a summary. The log measures the complete function, not an independent per-table cost breakdown.

**Migration and rollback.** All 5,000 canonical products reread unchanged. The real rebuild took 606 bounded steps: two empty drop steps, 157 backfill, 157 forward verification, 157 reverse summary and 133 reverse grant steps. It resumed a durable partial checkpoint, remained closed through `ready`, and audited 5,000 summaries and 4,250 grants with zero issues or warnings. The 608 metered calls (including begin and activate) used 84,101,168 B read and 6,965,536 B written, 43,968 index rows written; 86.576 s including local probes. This is a one-time migration cost, excluding seed and diagnostic probes. A later deliberate direct source edit under `close` left the old granted projection intact. A verification-only pass found the mismatch in 447 steps, denied activation, and the real source rollback hid the invalid product, served a valid control and rejected the prior start/end cursors.

**Parity and write cost.** All 16 ordinary traversals matched product identity, flattened order, page count and page-length distribution; all 48 search case/size pairs matched ordered IDs and membership. Latest traversed 4,250 visible IDs on 213/107 pages. The 120-row end range still signaled `SplitRecommended`, and a held empty nonterminal page still advanced. Both arms rejected 25 invalid inputs. Broad Arabic search stopped at 1,024/1,635; the long-token case and its prefix still missed, and the exact cohort returned 73/73. The matched CRUD workload passed 22/52 baseline/integrated public checkpoints including 15 stale replay cases in compact mode. Across 20 writes, read/write bytes were 35,809/25,776 before and 78,398/43,885 after. Both natural category activations matched all 126 scheduled workers for 2,000 products; total worker I/O was 17,605,691 to 28,006,246 B (**about 59.1% higher**). Extra rows, permit lookups and dual indexes trade write cost for cheaper public reads. The derived rows plus their explicit ordinary indexes add an estimated 15,464,060 B, not a physical storage measurement.

Under the same illustrative journey, uncached public bytes per visit fall from 192,001.15 to 63,197.25; fixed modeled monthly administration rises from 35,975,916 to 57,314,682 B. At 10,000 visits this is 1.8217 versus 0.6419 GiB/month without cache benefit. At 25,000 it is 4.5039 versus 1.5248 GiB: even compact exceeds the published team I/O allowance in that scenario. These are projections, not guaranteed traffic capacity.

The successful run removed both databases and retained three ignored `.convex/catalog-045b-2c7dfbac-14da-4103-bd23-bd52dc9f0b10-*.json` reports. `npm run test:performance -- --resume 2c7dfbac-14da-4103-bd23-bd52dc9f0b10` independently revalidated counters and fingerprints without starting a backend. An earlier attempt (`652f38df-2d9a-4c9b-8ef4-701acda2583f`) produced only a baseline receipt: its integrated child exited nonzero without a captured diagnosis. Its bytes are **excluded** above. The runner now captures child diagnostics and requires the pinned cached binary rather than resolving the latest release for this paired benchmark. No application check was weakened to obtain a result.

## 06.3 local media measurements

All numbers below are Edge canvas measurements from local synthetic fixtures.
They are not Cloudinary uploads, real provider requests or real catalog traffic.

| Fixture                    |  Input bytes | Output bytes |        Change |
| -------------------------- | -----------: | -----------: | ------------: |
| Photograph 1800x1200       | 478,896 JPEG | 130,826 WebP | 72.7% smaller |
| Detailed texture 2000x1000 |  175,617 PNG |   67,211 PNG | 61.7% smaller |
| Text 1600x900              |   53,472 PNG |  14,270 WebP | 73.2% smaller |
| Transparency 1000x1400     |   52,511 PNG |  16,084 WebP | 69.4% smaller |
| Portrait 600x1800          |  46,128 JPEG |   6,688 WebP | 85.5% smaller |

The old detailed-texture WebP-only result was 336,628 B. Candidate comparison
now selects 67,211 B PNG, which is 80.0% smaller than that prior result and
61.7% smaller than the synthetic PNG source. The five-sample mean is 45.9 KiB
and the median is 15.7 KiB. These are non-representative local synthetic
measurements, not real catalog averages. `ratio` is
`(1-output/input)*100`.

Capacity planning uses binary GiB:

| Stored images | Measured mean originals | 25% derivative estimate |
| ------------: | ----------------------: | ----------------------: |
|        15,000 |                0.66 GiB |                0.82 GiB |
|        20,000 |                0.88 GiB |                1.09 GiB |
|        30,000 |                1.31 GiB |                1.64 GiB |

Storage is a live snapshot and is separate from rolling 30-day processing.
Upload processing for 15,000/20,000/30,000 uploads is 15/20/30 credit units.
A first-request single thumbnail would be up to 15/20/30 separately metered
transformation credit units for the same asset counts; repeated cached delivery
does not repeat that transformation. Bandwidth is another rolling 30-day meter.
Actual image requests and bandwidth must be read from Cloudinary Console usage;
no background polling or provider API monitor is implemented.
