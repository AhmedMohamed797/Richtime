# Convex database schema

Phase 04.1 defines three application tables in `convex/schema.ts`. Convex supplies document IDs and creation times. Application timestamps are epoch milliseconds. Phase 04.2 provides the internal write operations and indexes below.

| Table        | Required fields                                                                                                                                            | Optional fields                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| categories   | name, slug, isActive, sortOrder, updatedAt                                                                                                                 | description, image, icon, syncCursor                                                  |
| products     | categoryId (Id of categories), name, normalizedName, slug, description, price, stock, colors, images, isOffer, isActive, isPublished, createdAt, updatedAt | oldPrice, amazonUrl, jumiaUrl                                                         |
| siteSettings | key (literal `site`), updatedAt                                                                                                                            | bannerImage, bannerTitle, whatsappNumber, phone, email, socialLinks (label/url pairs) |

The shared category contract in `shared/categories.ts` defines supported icon identifiers and the six initial development seed candidates in order: perfumes, toys, stationery, gifts, mens-bags and womens-bags. The schema permits future category rows and validates optional icon identifiers independently of category slugs. Offers uses the product flag. Seed implementation is pending. Settings remain empty until configured.

Product images, category images and banner images share embedded metadata: publicId, secureUrl, width, height, isPrimary, sortOrder, optional thumbnailUrl and optional alt. Store only verified Cloudinary references. Logo files stay local to the frontend. Price and oldPrice are integer Egyptian piastres. Stock is a single whole-product quantity.

## Domain limits and I/O planning

Product and category display names are trimmed to 2–150 Unicode code points. Descriptions are limited to 5,000. Active products require a nonblank description and exactly one primary gallery image. Inactive drafts may have zero images. Stock and piastre prices are nonnegative safe integers; oldPrice must exceed price. Zero stock preserves eligibility. isOffer is independent of category membership.

Slugs support Unicode letters and numbers separated by hyphens. Name edits retain the existing slug unless a replacement is supplied. Transactional index lookups reserve each candidate before writing. Generated product slugs try up to 32 candidates with numeric suffixes to bound transaction work. Supply an explicit unique slug if exhausted. Category and explicit slug collisions are rejected. The reserved category slug is `offers`. Maximum slug length is 120 code points.

Colors accept up to 20 entries of 1–40 trimmed code points with case-insensitive deduplication. The provisional six-image gallery maximum excludes thumbnail references. Images require a nonblank public ID (255), positive safe integer dimensions, nonnegative safe integer sort order and HTTPS delivery URLs. Sort order ties retain input order. Reject repeated IDs or delivery URLs and multiple primary images. Alt text is limited to 300. Metadata and URL checks establish shape only. Signed upload, ownership and delivery verification remain Phase 06 responsibilities.

Surrounding URL whitespace is trimmed first. The remaining URL has a 2,048-character limit and rejects internal whitespace, credentials, non-HTTPS schemes and nonstandard ports. Blank optional marketplace links are omitted. Approved exact hosts are amazon.eg, www.amazon.eg, jumia.com.eg and www.jumia.com.eg, each in its corresponding field. Affiliate query strings are retained verbatim. These limits bound per-document I/O and keep admin inputs usable. Settings allow optional phones (7–15 digits with common separators, 32 characters), email (254), a banner title (150), validated banner metadata and up to 20 HTTPS social links with labels up to 80 characters. Full replacement clears omitted optional settings.

Search normalization preserves display names separately. NFC, Arabic vowel marks, superscript Alef, tatweel, Alef variant folding, whitespace folding and lowercase produce a backend-derived search key. For example, `إِكْـسِسْوارات   ABC` becomes `اكسسوارات abc`. Taa marbuta and Alef maqsura remain distinct. Real local search observations are recorded below.

The current model keeps one product document. At 5,000 fictional products and 15,000 gallery references, product JSON totaled 15,358,786 bytes; that is not a storage charge. Compact projections reduce response bytes but still read full documents. In the uncached local sample `listLatest` read 59,674 bytes to return a 7,143-byte first page of 20 cards. See [PERFORMANCE.md](PERFORMANCE.md) for per-query database counters, gallery/description bands, assumptions and the compact-summary proposal. A schema change requires separate owner approval.

## Index contract

| Table        | Index                 | Equality prefix and purpose                                                                                     |
| ------------ | --------------------- | --------------------------------------------------------------------------------------------------------------- |
| categories   | by_slug               | slug lookup and transactional uniqueness                                                                        |
| categories   | by_active_sort        | isActive, sortOrder for ordered navigation                                                                      |
| products     | by_slug               | slug lookup and transactional uniqueness                                                                        |
| products     | by_category           | categoryId for reference checks and stable batch scans across every product state                               |
| products     | by_published          | isPublished for global listings                                                                                 |
| products     | by_category_published | categoryId, isPublished for public category pages                                                               |
| products     | by_offer_published    | isOffer, isPublished for public offers                                                                          |
| products     | search_name           | full-text normalizedName with isPublished and categoryId equality filters for global and category-scoped search |
| siteSettings | by_key                | singleton lookup for literal site                                                                               |

Convex appends _creationTime to ordinary indexes. Listings can order newest-first after their equality prefix. The separate category-only index keeps a synchronization cursor stable while workers update isPublished. Indexed reads and writes share one mutation transaction, including the referenced-category deletion check and singleton upsert.

## Publication transitions and recovery

A category change commits its new active state, resets its optional syncCursor to null, and schedules one internal batch atomically. Missing cursor means settled. A string cursor resumes an in-progress scan. Every public read in 04.3 must apply the shared publiclyVisible predicate inside its read transaction, including favorites, search, related products and detail reads. It requires a published, valid active product and an existing, active, settled category. Do this before exposing any fields or image references.

A worker reads the current target and cursor from the category. It scans at most 16 products per page with a 512 KiB read budget, revalidates eligibility, patches changed flags, checkpoints progress and schedules the next batch atomically. Product writes and moves independently derive flags against the destination category. Concurrent workers and toggles conflict on the category document and retry under Convex transaction semantics. A stale scheduled invocation consumes current progress or exits when settled. A reversal starts from the beginning. A failed worker leaves a durable cursor and the category hidden. Re-run the internal syncCategory with its category ID after correcting the failure. Completion removes the cursor. This trades temporary unavailability of a reactivated category for immediate, consistent hiding.

Paginate a bounded index range, validate candidates, and propagate the underlying continuation cursor and isDone even for an empty visible page. Never use the last returned visible item as the cursor or treat a short page as exhaustion. Newly eligible products behind a previously issued cursor require a fresh listing after a category transition. In the 04.4 test a held transition produced an empty nonterminal page followed by visible products, and a fresh listing recovered the product behind the old cursor. Natural reactivation of 2,000 products completed in 126 scheduled transactions, including the empty terminal page. The official per-transaction limits include 16 MiB read and written, 32,000 documents scanned and 16,000 written. [Convex transaction limits](https://docs.convex.dev/production/state/limits)

## Domain errors

Domain failures return ConvexError data with a stable code and field. Form mappings can distinguish TEXT_LENGTH, INVALID_NAME, INVALID_SLUG, RESERVED_SLUG, SLUG_TAKEN, INVALID_INTEGER, OLD_PRICE, COLOR_LIMIT, IMAGE_LIMIT, DUPLICATE_IMAGE, PRIMARY_IMAGE, INCOMPLETE_PRODUCT, INVALID_URL, INVALID_PHONE, INVALID_EMAIL, LINK_LIMIT, NOT_FOUND, CATEGORY_REFERENCED and DUPLICATE_SETTINGS. Schema shape failures are handled by Convex before the handler. Public admin wrappers require separate Phase 05 authorization.

## Auth and admin

Convex Auth-managed tables as required by the selected provider. Use a single provisioned identity and server-side allowlist. Keep admin metadata separate from publicly readable settings. GitHub OAuth is a candidate. Exact schema, provisioning, and recovery are pending Phase 05 approval.

## Invariants

Enforce unique slugs with transactional indexed checks and require a valid category reference. Every public path, including slug lookup, related products, offers, and search, must enforce both product and category visibility before returning records or image references. Use bounded server-side cursor pagination from the first listing queries. If publication state is materialized for indexed reads, verify safe transitions on product moves and category activation changes, including the largest expected category and concurrent edits. Test the chosen strategy in Phase 04 and use indexed reads to avoid unbounded scans or sparse post-filtering.

Price and stock must be safe integers. Offers are independent of old price and use a virtual section. Never accept arbitrary file identifiers from visitors. Favorites live in browser `localStorage` without a database table.

## Public read contracts

| Function                | Read path and response                                                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| categories.listPublic   | First 100 active candidates by_active_sort, excluding blocked categories and offers. Returns category IDs, names, slugs, icons and sort order.                                         |
| categories.getBySlug    | by_slug; adds optional description and public image URL. Invalid, absent or inaccessible slugs return null.                                                                            |
| products.listLatest     | by_published descending creation time, paginated summaries.                                                                                                                            |
| products.listByCategory | Visible category by_slug followed by by_category_published descending. Missing or blocked category returns a terminal empty page.                                                      |
| products.listOffers     | by_offer_published descending on both true flags.                                                                                                                                      |
| products.getBySlug      | by_slug with visibility check; returns null or details with category, description, colors, stock, availability and ordered public images. Marketplace links are omitted at zero stock. |
| products.listRelated    | Direct source ID and by_category_published, newest first. Inspects at most eight candidates and returns up to four visible peers. May return fewer.                                    |
| products.getByIds       | Direct ID lookups. Up to 20 input IDs before deduplication. Preserves first occurrence order, skips deleted or inaccessible records. Malformed IDs fail argument validation.           |
| products.searchByName   | search_name with isPublished and optional visible categorySlug resolved through by_slug. Public summaries retain engine relevance order.                                               |
| settings.getPublic      | by_key for site. Returns optional public banner title, URL and alt, contact fields and social links, or null.                                                                          |

Card summaries contain id, name, slug, price, optional oldPrice, available, isOffer, thumbnailUrl (falls back to primary delivery URL), and optional imageAlt. Product detail images contain only delivery URL, alt and primary marker, in gallery order. DTOs reduce transmitted bytes. Database reads still load underlying documents.

Pagination requires official paginationOpts so generated references work with usePaginatedQuery. Use 20 as the default UI page size and null as the starting cursor. Requested numItems must be an integer from 1 through 40. End cursors and client pagination IDs pass through; list scan budgets are set server-side to 64 rows and 1 MiB regardless of caller input. Page splitting on reactive updates can change the actual page size. Responses preserve isDone, continueCursor and any splitCursor/pageStatus. Continue after an empty nonterminal page, with bounded user-driven loading. Restart with null on invalidated cursors or changed filters. Keep the reactive page metadata together; independent requests on a changing catalog do not represent one frozen snapshot.

On the 04.4 local backend a replay with an explicit end cursor spanning 120 rows returned 120 items for a request of 20 and reported `SplitRecommended`. Neither the requested maximum of 40 nor the configured row budget is a universal response-size cap on such a range. The ordinary 20/40 forward traversals matched the expected IDs in order.

Search accepts up to 150 Unicode code points and 16 whitespace-separated normalized terms. Blank input is terminal. Alef, diacritics, tatweel, repeated spaces, Arabic token prefixes, English case and numbers matched the fixtures. “شنطة ADIDAS” ranked “شنطة Adidas” first and also returned “شنطة حريمي”. Multiple terms do not require every word to match. The 58-byte token “المستحضراتالتجميليةالطويلةجدا” produced no result for its full spelling or its shorter prefix “المستحضرات”. A broad 04.4 query stopped at 1,024 of 1,635 eligible name matches at both page sizes. The installed PaginationOptions documentation explicitly excludes search from maximumRowsRead and maximumBytesRead enforcement. Consider bounded improvements only in a separately approved change; never fall back to a full-table scan. [Convex text search](https://docs.convex.dev/search/text-search) · [Pagination options](https://docs.convex.dev/api/interfaces/server.PaginationOptions) · [Limits](https://docs.convex.dev/production/state/limits)
