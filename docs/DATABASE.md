# Convex database schema

Phase 04.1 defines three application tables in `convex/schema.ts`. Convex supplies document IDs and creation times. Application timestamps are epoch milliseconds. Application indexes and domain enforcement belong to 04.2.

| Table        | Required fields                                                                                                                                            | Optional fields                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| categories   | name, slug, isActive, sortOrder, updatedAt                                                                                                                 | description, image, icon                                                              |
| products     | categoryId (Id of categories), name, normalizedName, slug, description, price, stock, colors, images, isOffer, isActive, isPublished, createdAt, updatedAt | oldPrice, amazonUrl, jumiaUrl                                                         |
| siteSettings | key (literal `site`), updatedAt                                                                                                                            | bannerImage, bannerTitle, whatsappNumber, phone, email, socialLinks (label/url pairs) |

The shared category contract in `shared/categories.ts` defines supported icon identifiers and the six initial development seed candidates in order: perfumes, toys, stationery, gifts, mens-bags and womens-bags. The schema permits future category rows and validates optional icon identifiers independently of category slugs. Offers uses the product flag. Seed implementation is pending. Settings remain empty until configured.

Product images, category images and banner images share embedded metadata: publicId, secureUrl, width, height, isPrimary, sortOrder, optional thumbnailUrl and optional alt. Store only verified Cloudinary references. Logo files stay local to the frontend. Price and oldPrice are integer Egyptian piastres. Stock is a single whole-product quantity.

## Domain limits and I/O planning

Proposed 04.2 application bounds: trimmed names 1–160 Unicode code points, descriptions up to 8,000, slugs 1–120, up to 20 unique colors of 40 code points each, URLs up to 2,048 characters. Proposed maximum six images per product awaits owner approval. Three images is a planning average. Never store base64 or image binaries. Verify HTTPS host, image metadata and references in the appropriate protected flows.

Plan for 5,000 manually entered products and about 15,000 image references. Keep one product document initially. Listing queries must return compact projections; projections reduce network payload but the underlying document still contributes to database read bandwidth. In 04.4 measure full-document bytes read per indexed cursor page, including long descriptions and maximum galleries, before considering a separate summary table and its transactional maintenance cost.

Plan indexes in 04.2 for unique slug lookup, category references across publication states, effective public visibility by recency/category/offer, settings key and normalized Arabic name search. Enforce slug and singleton uniqueness transactionally. Validate safe integer prices, positive dimensions, nonnegative stock, primary image rules, valid category references and publication consistency in domain code. Schema field validation alone does not enforce these rules. Define effective publication from product and category state, including safe category changes. Implement bounded cursor queries and Arabic normalization/search in 04.3.

## Auth and admin

Convex Auth-managed tables as required by the selected provider. Use a single provisioned identity and server-side allowlist. Keep admin metadata separate from publicly readable settings. GitHub OAuth is a candidate. Exact schema, provisioning, and recovery are pending Phase 05 approval.

## Invariants

Enforce unique slugs with transactional indexed checks and require a valid category reference. Every public path, including slug lookup, related products, offers, and search, must enforce both product and category visibility before returning records or image references. Use bounded server-side cursor pagination from the first listing queries. If publication state is materialized for indexed reads, verify safe transitions on product moves and category activation changes, including the largest expected category and concurrent edits. Test the chosen strategy in Phase 04 and use indexed reads to avoid unbounded scans or sparse post-filtering.

Price and stock must be safe integers. Offers are independent of old price and use a virtual section. Never accept arbitrary file identifiers from visitors. Favorites live in browser `localStorage` without a database table.
