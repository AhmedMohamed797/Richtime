# Convex data model — proposed contract

Use Convex IDs and built-in creation timestamps. Actual validators and indexes to be implemented in Phase 04 after checking current docs. Store money as integer piastres (100 = EGP 1), format as EGP in UI. All timestamps are epoch milliseconds.

## categories

- name: string (Arabic), slug: unique string, description: optional string, image: optional ImageAsset, sortOrder: integer, isActive: boolean.
- indexes: by_slug, by_active_sort (isActive, sortOrder).
- Deletion: use the category-first product index to check for any reference, including drafts. Reject deletion while a product refers to the category. Reassign or explicitly remove the products first. The future Convex development seed includes six real categories in order: perfumes, toys, stationery, gifts, mens-bags, womens-bags. Offers is virtual and never a categoryId.

## products

- categoryId: Id<categories>; name, slug, description: string; priceMinor: nonnegative integer; oldPriceMinor: optional integer greater than priceMinor.
- stock: nonnegative integer; colors: string[] (trimmed and deduplicated); amazonUrl, jumiaUrl: optional HTTPS URLs.
- isOffer, isActive: boolean; images: ImageAsset[] (at least one for publication and exactly one primary when images are present); updatedAt: number.
- Required index coverage: slug lookup, category-first reference check across all publication states, and ordered public access for the home, category, and offer listings. A candidate if Phase 04 uses an effective publication flag is `by_slug`, `by_category` (`categoryId`), `by_public_updated` (`isPublic`, `updatedAt`), `by_category_public_updated` (`categoryId`, `isPublic`, `updatedAt`), and `by_offer_public_updated` (`isOffer`, `isPublic`, `updatedAt`). Confirm whether a category-first composite index can also serve the reference check before keeping both. Price indexes are deferred with price sorting.
- Index a normalized product-name field for search. Apply the same normalization to indexed names and query input. Filter by effective public visibility and by category when needed. Test Arabic letter variants, diacritics, and prefix and token behavior with representative names before committing to matching semantics.
- Related products: a bounded query within the same active category, returning only published products and excluding the current product.

## ImageAsset (embedded object)

publicId, secureUrl, alt: string; version: optional number; width, height: positive integers; isPrimary: boolean; sortOrder: integer. Store only verified Cloudinary references for product, category, and banner images. Category and banner images may use defaults for primary and ordering. Record the upload authorization and cleanup state required for one-time finalization and safe retries in Phase 06. Draft assets may be available through their direct delivery URLs.

## siteSettings

Single logical record: key (unique constant), bannerImage: optional ImageAsset, bannerTitle: optional string, whatsappNumber, phone, email: optional string, socialLinks: validated list. Index by_key; enforce singleton transactionally. No fake contact information.

## Auth and admin

Convex Auth-managed tables as required by the selected provider. Use a single provisioned identity and server-side allowlist. Keep admin metadata separate from publicly readable settings. GitHub OAuth is a candidate. Exact schema, provisioning, and recovery are pending Phase 05 approval.

## Invariants

Enforce unique slugs with transactional indexed checks and require a valid category reference. Every public path, including slug lookup, related products, offers, and search, must enforce both product and category visibility before returning records or image references. Use bounded server-side cursor pagination from the first listing queries. If publication state is materialized for indexed reads, verify safe transitions on product moves and category activation changes, including the largest expected category and concurrent edits. Test the chosen strategy in Phase 04 and use indexed reads to avoid unbounded scans or sparse post-filtering.

Price and stock must be safe integers. Offers are independent of old price and use a virtual section. Never accept arbitrary file identifiers from visitors. Favorites live in browser `localStorage` without a database table.
