# Product requirements — Richtime

## Goal and users

A public Arabic product catalog for roughly 5,000 products at launch scale, averaging three Cloudinary images per product (about 15,000 images), managed by one administrator. Visitors browse anonymously and purchase externally when eligible links exist. WhatsApp is for inquiries only. Prices are in EGP. The development budget is EGP 10,000. The operating target is zero mandatory monthly subscriptions, excluding domain registration and renewal.

## Launch requirements

- Home: logo/header, name search, one editable main banner, category navigation, offers, product grid, contact footer. The upper area is beige and the remaining body is white in light mode. The organization is Amazon-inspired and the identity is original.
- Seven initial visible sections: عروض، برفانات، ألعاب أطفال، أدوات مكتبية، هدايا، شنط رجالي، شنط حريمي. Offers is a virtual section based on the product’s `isOffer` flag; six initial real categories. Admin can add/edit/delete real categories. Each product has exactly one real category.
- Category pages: image and description for category, paginated product grid; cards show primary image, name and price, old price if applicable, availability.
- Product page: gallery at top, price and optional old price, description, available colors as text, remaining quantity, and out-of-stock state. Show valid Amazon/Jumia buttons when stock is positive and keep WhatsApp inquiries available whenever configured. Include simple related products from the same category, favorites, and sharing.
- Search by product name with Arabic support. Use server-side pagination for product listings and search from the start.
- Store favorites in the current browser's `localStorage` without an account or server synchronization. Share via native share when available or copy the URL.
- Admin: single provisioned account, login/logout, product CRUD, multiple images with one primary, category CRUD, prices, inventory, colors, external links, offer flag, publication status, main banner and contact settings. Inventory is one manually managed quantity per product, not per color, and is not synchronized with external marketplaces.
- Mobile-first Arabic RTL across mobile, tablet, and desktop. Include a beige and white light theme, dark mode, simple reduced-motion-aware animations, accessibility, basic SEO, and real domain deployment.

## Deferred / excluded

Deferred: price sorting, dashboard analytics and summary counts, Excel export, advanced SEO, dynamic social previews, automated backups, reviews, complex animations, and a recommendation engine.

Excluded: bulk import, Excel import, checkout, cart, payments, customer accounts, order/shipping management, multiple admins, and color-specific inventory.

## Acceptance

Anonymous visitors can browse and search published products in active categories. Public queries never expose unpublished product records, including their image references. Draft images may be reachable through their direct CDN URLs. Offers reflect the product flag without duplicate records. Zero stock displays غير متوفر and hides external purchase buttons. WhatsApp remains available when configured. Admin can maintain content. Anonymous callers cannot write or upload. All screens work in RTL at mobile and desktop sizes. Manual backup and verified restoration of the database and images are mandatory before production launch.

## Pending owner inputs

Confirm the banner copy, contact details, domain, and who will prepare launch content. The single administrator enters products manually through the future dashboard. Approve the final admin authentication and account recovery strategy in Phase 05. No real product data or affiliate status is assumed.
