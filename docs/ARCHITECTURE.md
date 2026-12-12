# Technical architecture

## Components

Cloudflare Pages hosts the React, Vite, and strict TypeScript SPA. Convex is approved for development for the backend and database, with Convex Auth for admin authentication. Cloudinary stores and delivers all product, category, and banner images. The admin obtains signed authorization from Convex, uploads directly to Cloudinary, and finalizes an asset reference through Convex. Cloudinary secrets stay server-side.

## Project structure

The Vite entry point is `src/main.tsx`. `src/app/` owns the Declarative React Router tree and the seven Phase 03 navigation entries. `src/components/layout/` contains the public shell, navigation, and theme control. `src/components/shared/` contains the container, page heading, and loading, empty, and error states. `src/components/ui/` contains the shadcn Radix primitives for Button, Input, Card, Skeleton, DirectionProvider, and Dropdown Menu.

`src/pages/` holds the homepage foundation and route placeholders. `src/providers/` manages the theme, `src/styles/` defines tokens and accessibility defaults, and `src/lib/` formats EGP from integer piastres. `tests/` holds the Playwright foundation suite. Planning documents live in `docs/`. The `@/` alias is declared in TypeScript and consumed by Vite's `resolve.tsconfigPaths`.

## Routes

| Public path         | Phase 03 behavior                                                                                 |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| `/`                 | Storefront shell, banner placeholder, category navigation, and catalog empty state.               |
| `/categories/:slug` | Arabic placeholder for `perfumes`, `toys`, `stationery`, `gifts`, `mens-bags`, and `womens-bags`. |
| `/offers`           | Placeholder for the virtual offers section.                                                       |
| `/products/:slug`   | Product detail placeholder.                                                                       |
| `/search?q=...`     | Search placeholder. The header search field is visibly disabled.                                  |
| `/favorites`        | Favorites placeholder.                                                                            |
| `*`                 | Arabic not-found screen with a home link. Unknown category slugs use the same screen.             |

| `/admin/login` | Arabic RTL Google sign-in card, loading states and safe Arabic errors. |
| `/admin` | Loading-safe protected placeholder; anonymous visitors redirect to `/admin/login`, unauthorized identities are denied and only the server-authorized administrator proceeds. |

Planned dashboard paths in later phases are `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/categories`, and `/admin/settings`. The storefront SPA displays a client-side 404 view on unknown paths. Verify deep links and SPA fallback again on Cloudflare Pages before release.

## Direction and appearance

The HTML document declares Arabic and RTL, and shadcn's Radix DirectionProvider sets component direction. The shell uses logical spacing and alignment, an accessible skip link, and focus transfer to the main content on path changes. The theme provider supports light, dark, and system modes. An early HTML script resolves the stored preference before application scripts load. See `DESIGN_SYSTEM.md` for the first-visit behavior and tokens.

## Local backend

The storefront optionally mounts the official Convex React provider using the public Vite URL. The standalone frontend and its tests can run without a backend. The 04.5B schema has three authoritative catalog tables, two derived card tables and one internal control table. `health.ping` remains a constant read-only connectivity query. The CLI generates API/data model files and stores the linked development state locally. Phase 04.6 activated compact reads on `rich-time/richtime` at `http://127.0.0.1:3210`. See README for commands.

## Data and security

Public functions return only the fields required for their views. A product or its image references may enter a public response only when both the product and its category are active. Apply indexed visibility and bounded server-side cursor pagination from the first catalog queries, including Arabic name search. Use `DATABASE.md` for the index and search contract.

Protected functions and image operations call a shared server-side guard tied to one provisioned admin identity. Phase 05.1 uses Convex Auth v2.1.0 with the Google OIDC method and mounts the Convex Auth React provider. The Google profile comes from the validated OIDC `id_token`; authorization uses only the verified Google `sub` claim, never an email or client role. `convex/authz.ts` provides `requireAdmin`; it fails closed if `RICHTIME_ADMIN_GOOGLE_SUB` is missing or if no live session, matching application user, verified email claim, and stable subject can be proven. `convex/users.ts` rejects the first OAuth callback before inserting a `users` row unless the profile is approved and verified. No public registration or password, magic-link, passkey, anonymous, or customer-account method is mounted.

Convex Auth v2.1.0 uses a 60-second access token, 30-day session maximum,
30-day refresh inactivity timeout, rotating refresh tokens and
server-readable live sessions. The SPA stores namespaced access/refresh token
keys in browser `localStorage` and invalidates the server session through the
official sign-out mutation. Protected route loading redirects anonymous visitors
and reruns server authorization for direct navigation. Subject replacement
rejects an old identity even if its Convex session row remains live; see
[SECURITY.md](SECURITY.md) for recovery and handover limitations.

The administrator is provisioned outside the application from the owner's actual Google account. The owner supplies the Google `sub` value to Convex environment configuration; do not infer it from the Convex dashboard account or a client-supplied email. Account recovery requires restoring the original `sub`, removing stale sessions only after owner review, or a separately approved re-provisioning flow. Catalog writes and maintenance remain internal and existing public catalog reads stay unauthenticated. Keep backend validation independent of frontend Zod. Limit purchase URLs to exact approved HTTPS marketplace hosts and show them only above zero stock. Use a validated configured number and encoded inquiry text for WhatsApp, including at zero stock. Avoid unsafe HTML rendering. Store favorites in browser `localStorage`.

## Image lifecycle

Issue short-lived, single-use app authorization only to the admin. Bind it to a server-generated asset ID, folder, asset type, signed preset, and restricted parameters with overwrite disabled. Enforce its expiry and consumption on the server. Cloudinary upload signatures have their own documented validity window, so app authorization expiry and provider signature expiry are separate. Confirm the exact expiry and upload limits in Phase 06.

Phase 06.2 stores tickets and verified assets in `mediaAssets` and deletion work in `mediaDeletionRequests`. Public mutations call `requireAdmin`; missing Cloudinary configuration fails closed. A 10-minute application ticket has a consume-once `verifying` transition. Provider metadata is fetched through an authenticated Admin API request, compared with the server public ID/folder/cloud and limits, and only then persisted as `verified`. Attached assets reserve a bounded catalog reference before deletion can proceed.

Verify the Cloudinary response signature and reconcile its signed public ID and version with the authorization. Verify ownership, file type, format, byte size, dimensions, and delivery reference using trusted Cloudinary metadata before persisting. The proposal is JPEG/PNG/WebP with a maximum of six images per product pending owner approval. Use compressed originals, bounded responsive transformations, lazy loading, explicit dimensions, and alt text. Draft images may be reachable through direct CDN URLs. Public Convex reads must omit unpublished product records and their image references.

Update database references before deleting replaced assets. Track expired uploads and orphaned assets with bounded, retryable cleanup. Recheck references before deletion, including during concurrent updates. Keep the API secret server-side and restrict signing to the approved upload flow.

The detailed media setup, capacity model, signed-upload lifecycle, owner setup and backup plan are maintained in [MEDIA.md](MEDIA.md). No media schema or upload endpoint is added in the planning phase.

## Deployment and cost

Use GitHub for source hosting and Cloudflare Pages with build command `npm run build` and output `dist`. Use separate development and production Convex deployments where shared free quotas permit. The public Convex URL is client configuration. Auth secrets and Cloudinary credentials stay server-side. Test SPA fallback, domain, and TLS before release.

The operating target is zero mandatory monthly subscriptions, excluding domain registration and renewal. On 2026-12-12 Convex support confirmed that Richtime can launch commercially on Free. The owner chose Free. No mandatory monthly fee, credit card or automatic overage charges apply. Hard caps can cause writes and function calls to fail if usage stays over the limits. Keep billing disabled unless the owner explicitly approves a change. Recheck provider terms, usage limits, and billing behavior before production deployment. Track database I/O, function calls, database and media storage, CDN bandwidth, and transformations. Use free plans without paid activation. Free quotas do not guarantee availability. Do not generate artificial keep-alive traffic.

## SEO limitation

The SPA includes basic metadata, semantic HTML, and shareable URLs. Advanced SEO and dynamic social previews, including any associated prerendering or SSR, are deferred.

## Quality gates

Verify typecheck, lint, formatting, production build, business rules, authorization, responsive and keyboard behavior, direct URL refresh, and upload/delete failure handling in the applicable phases. Complete a manual backup and verify restoration of the database and Cloudinary images before production launch. Document the verified recovery procedure for handover.

## Catalog write boundary

`convex/catalog.ts` owns the six internal operations: `saveProduct`, `deleteProduct`, `saveCategory`, `deleteCategory`, `saveSettings`, and scheduled `syncCategory`. Each registers through `catalogMutation` in `catalogDomain.ts`. Its handler receives `get`/`query`, the scheduler and explicit domain writes, not a raw writer. The boundary checks maintenance state inside the transaction. A product change and its summary/permit update commit together, including deletion and category-worker updates. A failed mutation commits neither. The input fields and business validation remain in `fields.ts` and `validation.ts`. ESLint restricts raw mutation registration outside the domain and maintenance modules. There is no public administrative mutation or authenticated admin UI.

Phase 07.2 adds protected category operations in `convex/categories.ts`
through `protectedCatalogMutation`. They reuse `saveCategoryDomain` and
`deleteCategoryDomain` plus the existing catalog writers, so publication,
summary and permit integrity remain in one transaction. `/admin/categories`
is a lazy-loaded Arabic RTL admin page and uses only real Convex queries and
mutations. It provides visible/hidden controls, bounded reorder controls,
permitted text/icon edits and referenced-category deletion confirmation.

`summaryProjection.ts` derives one stable row per product and a revocable SHA-256 projection binding for eligible products. Private-only edits need no derived rewrite. The category worker still uses its original stable product index, durable `syncCursor` and 16-product budget. Readers check the current category, not a copied category flag. `catalogMaintenance.ts` is a separate internal operator boundary for bounded rebuild, audit, cutover and rollback. These boundaries are application code, not database triggers: privileged Dashboard operations, imports, restores or future unreviewed writers can bypass them. See the [recovery procedure](DATABASE.md#migration-and-recovery).

## Public reads

Each query reads the one serving state. In compact mode `cardReader.ts` uses indexed summaries, a unique product-bound permit and a per-query category cache in the same snapshot. No full product is read to authorize a list, related or favorite result. Details always validate the authoritative product and live category. Explicit source rollback uses the retained product indexes and original visibility predicate, not a per-card fallback. Closed or ambiguous control state returns empty DTO results (or null), including navigation and settings. DTO validators, public product IDs, bounded page arguments, search normalization and relevance ordering are unchanged. Active pagination windows carry an opaque generation on both continuation and split cursors; discard the whole window when reopening. The storefront remains independent; use the generated API and `usePaginatedQuery` with `initialNumItems: 20` when integrating it.

## Performance test boundary

`tests/performance/` is an opt-in Node harness, not application code or a catalog import feature. It copies the current Convex functions and test-only internal fixtures into a new anonymous local project. Before writing, it checks the project-local state, both ports, loopback origin, live deployment name, a run-specific identity challenge and an empty catalog. Public traffic uses a separate unauthenticated HTTP client. The normal development deployment, storefront and cloud do not participate. [PERFORMANCE.md](PERFORMANCE.md) distinguishes local execution counters, serialized payloads and modeled production usage.

The checkpointed 04.5 prototype is an implementation reference only. The 04.5B benchmark takes baseline application bytes from the pinned local Git object and compact application bytes from the working source, not from a template overlay. The public/security smoke suites also provision their own local deployment; no fixture is registered in the main application. The owner completed local linking. Hosted deployment requires separate approval.

## 06.3 reusable media delivery

`src/lib/image-upload.ts` owns browser preparation and direct signed upload.
It normalizes EXIF orientation through decoded canvas pixels, strips source
metadata by re-encoding, validates type/size/dimensions and returns a bounded
prepared `File`. `src/lib/cloudinary-delivery.ts` validates only versioned
original HTTPS delivery URLs on the exact Cloudinary host and optional cloud
name. `src/components/media/product-image.tsx` adds stable responsive layout,
lazy/eager loading policy, async decoding, Arabic alt text and theme-compatible
loading/error/fallback states. It does not read or mutate the compact Convex
read model and is not a product card or full storefront integration.

The delivery policy is one verified optimized original asset plus a bounded
320 px thumbnail variant only if future measured card traffic justifies it.
No eager transform, arbitrary width/DPR matrix or browser-supplied
transformation is accepted. Preserve versioned `secureUrl` URLs and browser/CDN
caches. Delivery validation is defense in depth; provider metadata and
server-side authorization remain authoritative.
