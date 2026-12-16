# Cloudinary media setup and capacity plan

## Official verification

Verified from official Cloudinary sources on 2026-12-12:

- The [Free plan pricing](https://cloudinary.com/pricing) and official [billing guide](https://cloudinary.com/documentation/billing_and_plans) provide no credit card requirement, a $0 free tier and 25 monthly credits.
- The Free plan's 25 credits are pooled across storage, transformations and image bandwidth. One credit equals 1 GB of managed storage, 1 GB of image bandwidth, or 1,000 image/video processing transformations. Video bandwidth is 1 GB per credit on Free.
- The official [Free plan FAQ](https://cloudinary.com/documentation/developer_onboarding_faq_free_plan) says the Free plan can support production without restriction, so long as 30-day usage stays within the allowance.
- Storage is a live snapshot of originals, generated cached derivatives and backed-up revisions. It is not a monthly rolling metric.
- Transformations and bandwidth use a rolling 30-day window on Free. Cached delivery of an existing derivative does not consume another transformation credit. Upload traffic itself is not delivered bandwidth.
- Uploaded images consume a planning allowance of one transformation credit unit per 1,000 uploaded images. This is separate from generated derivatives and is not the source-size cost.
- Cloudinary sends warnings when usage approaches/exceeds allocation and may later disable the account after repeated notifications. Add-on quotas, if ever enabled, are separate hard quotas. Re-enabling a disabled account may require choosing a suitable plan.
- The [Terms of Use](https://cloudinary.com/tou) grant use for owned or operated business websites and applications. The terms do not prohibit a commercial product catalog. This plan keeps Cloudinary content lawful, licensed and appropriate; no infringement or abusive content is assumed.
- The [Acceptable Use Policy](https://cloudinary.com/trust/aup) prohibits opening multiple accounts to bypass usage restrictions or gain additional storage/usage. One Free account is the default.
- Exact per-account limits for upload size, image resolution, users and product environments are not fixed in a reusable public table. They are listed in the Cloudinary Console **Account > Usage limits** and can also be returned by the usage API. The owner must verify the exact account values when the account is created.

Commercial eligibility is confirmed for a normal commercial website by the Free-plan FAQ and the Terms of Use. The account owner should still accept the current Terms and verify the account's usage limits before production. No paid plan or billing activation is approved.

## Existing catalog audit

The existing public behavior remains unchanged:

- `products` is authoritative and `isPublished` is derived transactionally from publication eligibility.
- `productSummaries` supplies compact card data and `publicationGrants` binds each public summary to its source projection.
- Public detail reads return ordered images from `products.images`.
- Only one primary image is required for active/publication-ready products.
- The existing image shape is `publicId`, `secureUrl`, `thumbnailUrl`, `width`, `height`, `alt`, `isPrimary`, `sortOrder`.
- Validation limits product galleries to six images and rejects repeated IDs/URLs and multiple primary images.
- Public publication omits unpublished products and inaccessible categories. Draft images are not exposed by public reads.

Cloudinary metadata must be verified before a call to an existing catalog writer can persist the image. Preserve the existing publication transaction: a product and summary/permit update must continue to commit together. Cloudinary attachment must not weaken or bypass `catalogMutation`, `requireAdmin`, publication grants or category visibility.

No schema table or field is changed in this phase.

## Capacity model

Assumptions:

- Compare 15,000, 20,000 and 30,000 stored images.
- Compare average source sizes of 100, 150, 250 and 500 KiB.
- Stored asset count and uploads in the current 30-day period are separate quantities. Existing assets do not consume upload or new-transformation credits merely because they exist.
- Uploaded images consume one credit unit per 1,000 uploads, with the exact count rounded according to actual usage. Replacements and new assets consume upload credits in the period in which they occur.
- Derived storage and transformation credits depend on derivative URLs, not source file size.
- The single-asset strategy serves one optimized original and no eager derivative. It may use Cloudinary `f_auto,q_auto` and strict delivery resizing where justified.
- The limited-variant strategy adds one 320 px thumbnail derivative. Derived-cache storage is modeled conservatively at 25% of original source storage; this estimate is not a provider guarantee.
- Provider backup/revision storage and external manual backup storage are not included in the default table. Existing backup settings must not be disabled. External backup is outside Cloudinary managed storage.

### Stored originals

All sizes use binary GiB for consistent storage units.

| Stored images |  100 KiB |  150 KiB |  250 KiB |   500 KiB |
| ------------: | -------: | -------: | -------: | --------: |
|        15,000 | 1.43 GiB | 2.15 GiB | 3.58 GiB |  7.15 GiB |
|        20,000 | 1.91 GiB | 2.86 GiB | 4.77 GiB |  9.54 GiB |
|        30,000 | 2.86 GiB | 4.29 GiB | 7.15 GiB | 14.31 GiB |

### Single optimized asset versus limited thumbnail

The limited-variant column adds an estimated 25% thumbnail derivative cache to the originals.

| Stored images | 100 KiB single/limited | 150 KiB single/limited | 250 KiB single/limited | 500 KiB single/limited |
| ------------: | ---------------------: | ---------------------: | ---------------------: | ---------------------: |
|        15,000 |        1.43 / 1.79 GiB |        2.15 / 2.68 GiB |        3.58 / 4.47 GiB |        7.15 / 8.94 GiB |
|        20,000 |        1.91 / 2.38 GiB |        2.86 / 3.58 GiB |        4.77 / 5.96 GiB |       9.54 / 11.92 GiB |
|        30,000 |        2.86 / 3.58 GiB |        4.29 / 5.36 GiB |        7.15 / 8.94 GiB |      14.31 / 17.88 GiB |

A provider revision or backup copy can add roughly one original-sized copy. For 30,000 images at 500 KiB, originals plus revision copy plus thumbnail cache can approach 28.62 GiB before any revision derivative cache or other assets. This exceeds the 25-credit storage pool and makes 500 KiB unsuitable as a normal target.

### Upload and derived transformations

| Uploads in 30 days | Upload credits | One thumbnail derivative |
| -----------------: | -------------: | -----------------------: |
|             15,000 |             15 |         up to 15 credits |
|             20,000 |             20 |         up to 20 credits |
|             30,000 |             30 |         up to 30 credits |

The thumbnail count means distinct new derivatives, not repeated requests. Cached repeats do not create additional transformation credits. No eager thumbnail generation is enabled by default.

For exactly 5,000 stored images, one thumbnail derivative for each image
creates 5 derivative transformation credits (5,000 / 1,000), plus upload
credits for uploads in the 30-day period. It does not create 5,000 derivative
credits or upload credits for an existing asset that is not re-uploaded.

A full thumbnail/card/detail strategy would generate up to 45/60/90 credits for 15,000/20,000/30,000 assets if all three derivatives are newly requested. It is not recommended.

### Traffic, product views and image requests

These quantities are intentionally distinct:

- A website visit is a session/page arrival.
- A product view occurs when a visitor opens or loads a product page.
- An image request occurs when the browser successfully requests a delivered image asset.

| Scenario   | Visits/month | Product views/visit | Product views/month | Image requests/view | Delivered KiB/request |  Bandwidth | Bandwidth credits |
| ---------- | -----------: | ------------------: | ------------------: | ------------------: | --------------------: | ---------: | ----------------: |
| Small      |       10,000 |                0.25 |               2,500 |                   5 |                   100 |   1.19 GiB |                 2 |
| Typical    |      100,000 |                0.50 |              50,000 |                   5 |                   100 |  23.84 GiB |                24 |
| Growth     |      500,000 |                0.60 |             300,000 |                   5 |                   150 | 214.58 GiB |               215 |
| Worst case |    1,000,000 |                0.80 |             800,000 |                   8 |                   250 |   1.49 TiB |             1,524 |

Browser cache, lazy loading and CDN cache can reduce actual delivered bytes. Bandwidth is a 30-day delivered-asset metric. Product views and image requests must be instrumented separately instead of inferring one from another.

### Pooled 30-day estimate

For 30,000 stored images at 250 KiB, one thumbnail strategy, 30,000 actual uploads and one first-request thumbnail per image:

- 7.15 GiB originals plus an estimated 1.79 GiB thumbnail cache = 8.94 GiB snapshot storage.
- 30 upload credits plus up to 30 thumbnail transformation credits.
- Typical traffic at 23.84 GiB = 24 bandwidth credits.
- Approximately 84 pooled credits before revisions/backups or traffic growth.

This is illustrative. The same 25-credit pool may be exhausted by storage, bandwidth or transformations. At 500 KiB and worst-case traffic, the risk is materially higher.

Recommended operational targets:

- Use 100–150 KiB optimized originals; 250 KiB is an exceptional review case and 500 KiB is not a normal target.
- Prefer one optimized WebP asset. Add one strict thumbnail variant only where repeated card delivery justifies it.
- Use lazy loading, fixed dimensions, browser/CDN caching and cacheable strict transformations.
- No eager transformation by default.
- Use strict formats and dimensions: WebP primary, PNG only for meaningful transparency, JPEG fallback only where needed.
- Upload in bounded batches. Do not assume that building the catalog uploads every stored image in one month.
- Monitor at 70%, 80% and 90% of the 25-credit allowance and relevant account limits.

## Client-side compression

Use a native browser canvas pipeline without a new package:

1. Accept JPEG, PNG and WebP input. Reject unsupported MIME types and invalid/zero dimensions.
2. Apply EXIF orientation from browser image decoding before writing. Strip EXIF/GPS and metadata by re-encoding, not by copying the source bytes.
3. Decode locally and normalize the largest side to 1,600–2,000 px for detail images. Use 1,600 px for the first implementation unless owner-reviewed product imagery requires more detail.
4. Prefer WebP output for photographic and non-transparent images. Use PNG when the alpha channel is meaningful. JPEG is an input fallback and also an output fallback for browsers that cannot encode WebP.
5. Encode WebP, JPEG and PNG candidates at quality 0.86 (WebP preferred for opaque images; PNG when the alpha channel is meaningful; JPEG fallback for opaque images when WebP is unavailable). Prefer the smallest candidate at or below the 250 KiB preferred target; otherwise the smallest candidate at or below the 500 KiB hard cap; if every candidate exceeds the cap, the staged downscale fallback re-encodes at smaller dimensions until compliant. Do not reduce dimensions or quality outside this fallback. Keep output under 500 KB, with 250 KB as the preferred target.
6. If a browser cannot encode WebP, fall back to JPEG or PNG according to transparency. Preserve transparency for PNG. Never silently convert transparency to a black/unknown background.
7. Reject/ask for replacement if width or height exceeds source-dimension limits, after decompression, or if the decoded dimensions do not match a legitimate image.
8. Show local preview and indicate the compressed bytes only after successful encoding. Retain one clear retry action.

Avoid gratuitous dependencies. The browser must not depend on filename extensions or client MIME only. Server verification remains authoritative.

## Proposed Cloudinary delivery variants

- Default: serve the optimized original through `f=auto,q=auto` and fixed strict dimensions only when needed.
- Optional card thumbnail: `w=320,h=320,c=pad,b=white,f=auto,q=auto:eco`, limited to repeated card delivery.
- No separate detail/gallery derivative is required unless real usage measurements justify one.

No advanced effects, text/image overlays, remote URLs or arbitrary dimensions should be available to the browser. These named variants or a small fixed allowlist can be approved later. `q=auto` and `f=auto` are delivery optimization choices; do not add `e_*` or incoming transformations at upload until measured.

## Secure signed browser upload architecture

Phase 06.2 implements the following server and client primitives:

1. The SPA calls a Convex protected action/mutation, not a public or anonymous endpoint.
2. The handler calls `requireAdmin` and derives authorization from the live server session and verified subject.
3. It creates one bounded pending-upload record and server-generated upload ID/public ID.
4. It signs only fixed parameters: a server folder, server public ID, resource type `image`, overwrite `false`, and allowed formats.
5. The public ID is unique to the pending ticket and never supplied by the client. The Cloudinary signature is valid for one hour according to official Cloudinary documentation.
6. The application ticket has a shorter reviewed expiry, for example 10 minutes, and is consumed once during successful or terminal finalization. Ticket expiry is independent from provider signature expiry.
7. The client receives `cloudName`, `apiKey`, `signature`, `timestamp`, `folder`, `publicId`, and endpoint; it never receives or supplies the API secret or arbitrary upload parameters.
8. The browser uploads directly to Cloudinary signed API. There is no unsigned preset and no client-supplied signature parameters.
9. Replay with the same ticket is rejected after consume-once finalization. Because a provider signature remains valid for one hour, provider replay protection also requires unique public IDs, overwrite prevention and server-side metadata reconciliation; the application-level ticket is not a provider signature guarantee.
10. A failed upload leaves a bounded pending record. Retry creates a new authorization or new public ID without attaching the asset until provider metadata is verified.
11. Expired tickets and uploaded/failed artifacts are cleaned by bounded, reference-aware jobs. Cleanup never deletes a publicId that is attached or pending finalization.

Convex must enforce rate limits by a short time bucket and/or maximum pending authorizations per administrator. A fixed maximum of 6 active product-gallery attachments also bounds replacement and retry work. Provider Admin API/Upload API calls should use bounded functions and timeouts.

## Upload verification

The finalization mutation must verify:

- live admin session and pending authorization;
- returned `public_id`, `asset_id`/signature response, `version`, `resource_type`, `format`, `bytes`, `width`, `height`, `folder` and delivery `secure_url`;
- public ID and folder match the server-generated pending record;
- format is `jpg`, `jpeg`, `png` or `webp`;
- resource type is `image`;
- byte and dimension limits are not exceeded;
- Cloudinary trusted metadata/API lookup agrees with the browser response;
- no asset with an existing product reference is replaced or deleted accidentally;
- the asset belongs to the chosen Cloudinary environment/account.

Finalization uses an authenticated server lookup for the expected ID. Browser response data alone cannot establish ownership.

## 10.6B security controls

- `media.authorizeUpload` uses the new `by_owner_created` index to count up to ten tickets issued in the previous ten minutes across all statuses, in the issuance transaction. The independent twelve-pending cap remains. Abandonment and successful uploads do not reset the window. This can slow rapid manual entry. Verify index availability before rollout.
- Only a fresh owned pending ticket in the current namespace can begin finalization. The ten-minute deadline applies at both consumption and completion. Internal lookup recovery is restricted to transient failures on consumed, unexpired tickets with matching identity. Do not replay finalization for failed or verified uploads. Reconcile legacy IDs manually.
- [Cloudinary signatures](https://cloudinary.com/documentation/authentication_signatures) can still authorize provider uploads for one hour and do not bind the uploaded bytes or resource type. Unique IDs and disabled overwrite reduce replay impact. Never destroy during that hour. A late file cannot become an attachment through an expired ticket. Quarantine unmatched assets for owner review, including unexpected resource types and failed or interrupted verification.
- `categories.saveAdmin` accepts an optional top-level `imageAssetId`. Omission keeps the current image, null removes it and a verified owned category asset supplies all new metadata. Assignments, replacements, removals and category deletion update the ledger transactionally. Membership comes from up to 100 category rows including hidden ones. The ledger counts every member and points to one remaining member. Reject overflow, inconsistent counts, invalid replacement targets and pending deletion. Legacy mismatches need reconciliation. Generic reservation/release is restricted to settings banners. Settings cannot introduce a raw banner URL.
- Last-reference cleanup waits through signature expiry. Check owner, namespace, uniqueness, status, reference count, live categories and settings. To detect stale embedded product references, the worker also checks up to 128 pages of 64 products with a 512 KiB page budget. Block on incomplete traversal. At 5,000 products this can add about 79 queries per deletion before retries, potentially more with large rows. Measure Free usage before enabling substantial cleanup. Ordinary catalog reads do not perform this scan.
- Re-fetch provider metadata, require the same image/upload public ID, immutable asset ID and version, recheck local eligibility, then request [destruction by asset ID](https://cloudinary.com/documentation/image_upload_api_reference#destroy_by_asset_id). Only an explicit successful result completes the request. Missing identity, 404, mismatches and ambiguous results fail closed. Inspect failed requests after three attempts. Never force a public-ID fallback. There is no atomic transaction between provider lookup and destruction. Prevent out-of-band changes and suspend cleanup during restoration.

## Replacement and deletion

Replacement is transactional in the application boundary:

- Issue a new pending asset authorization.
- Upload and finalize the new asset.
- Patch the product record so the new image metadata replaces the old image reference while preserving primary/sort order and publication projection integrity.
- Only after the product transaction is verified successfully, schedule/perform orphan cleanup for the old asset.
- Never destroy an asset while another product/category/setting row or pending operation still references its `publicId`.
- If finalization fails after upload, mark pending/failed and leave the asset orphanable only after its expiry plus one bounded cleanup pass.
- Recheck references immediately before Cloudinary destruction.

Deletions use idempotent operations keyed by asset/public ID and deletion request ID. Retrying destroy must succeed or remain safely pending; it must not delete a re-referenced asset. Update Convex references before provider deletion. If provider deletion fails, preserve a retryable tombstone and do not expose a permanently missing public reference.

## Pending, orphan and failure lifecycle

Proposed pending record fields, for implementation later:

- `uploadId`, `publicId`, `cloudName`, `ownerUserId`, `assetType`, `targetType`, `targetId`
- `purpose`: `product`, `category`, `banner`, or `replacement`
- `status`: `pending`, `uploaded`, `attached`, `failed`, `expired`, `deleting`, `deleted`
- `signatureExpiresAt`, `authorizationExpiresAt`, `consumedAt`, `attemptCount`
- `replacementOf`, `resultVersion`, `format`, `bytes`, `width`, `height`, `secureUrl`
- `lastErrorCode`, `createdAt`, `updatedAt`

Lifecycle:

1. `pending`: authorization issued, no Cloudinary asset known.
2. `uploaded`: provider result verified, Convex attachment not yet committed.
3. `attached`: referenced by product/category/settings and publication integrity checked.
4. `failed/expired`: no attachment; eligible for bounded retry or cleanup after reference checks.
5. `deleting/deleted`: provider cleanup state; repeat operations remain idempotent.

Phase 06.2 API contracts:

- `media.authorizeUpload` is a protected mutation. It returns the
  server-generated public ID, cloud name, API key, timestamp, signature,
  folder, endpoint and application expiry. It never returns the API secret.
- `mediaNode.finalizeUpload` is a protected action. It consumes the ticket,
  re-fetches provider metadata and returns only the Convex asset ID and
  verified status after all metadata checks pass.
- `media.reserveAttachment`, `releaseAttachment`, `requestDeletion` and
  `abandonUpload` are protected lifecycle mutations.
- `mediaNode.reconcileFailedAssets` and `processDeletionRequests` are bounded
  internal actions. They use at most 10 rows, 5-second provider timeouts and
  retry caps.

Real integration smoke test, owner review only:

1. Confirm no billing/add-on/usage-limit change and remain in the owner's account.
2. Upload one disposable image in `richtime/dev` through `/admin`; verify it
   appears as verified and its public ID starts in the configured folder.
3. Finalize once, replay the same ticket and confirm a consumed-ticket rejection.
4. Wait past a separate 10-minute ticket expiry or start one and abandon it;
   confirm no catalog attachment and bounded cleanup.
5. Reserve an attachment, attempt deletion and confirm reference protection.
6. Release the reservation and perform one deletion request; verify provider
   state and Convex tombstone.
7. Remove the disposable asset and provider result. Do not run a bulk deletion.

Final review on 2026-12-12:

- Windows disposable-fixture cleanup is fixed and both local public suites exit 0.
- All required Cloudinary environment names are present. Values and secrets
  were not printed or stored in documentation.
- The live smoke remains unexecuted because there is no upload control in the
  current protected `/admin` placeholder. Real provider work requires owner
  browser authentication and an explicit follow-up owner gate.
- No real Cloudinary asset, variant or catalog product exists from this phase.

## Live smoke root-cause correction

The live FormData previously combined a server public ID containing
`richtime/dev/...` with a separate `folder=richtime/dev`, producing a doubled
folder public ID. It is corrected by sending the folder separately and only the
ticket suffix as `public_id`.

The earlier legacy doubled-folder retry was retired in 10.6B. Current finalization uses only the exact issued public ID. Provider metadata uses `asset_folder` when present and otherwise `folder`.

Scheduled cleanup must be bounded, account-scoped, and reference-aware. It must not scan unbounded Convex tables or delete assets solely from uncorrelated Cloudinary timeouts.

## Owner account setup

No account, credential or upload is created in this planning phase.

1. Sign in with the owner's intended identity on Cloudinary Console.
2. Use one Free account by default. Do not enter a credit card, activate billing/add-ons or open additional accounts to increase quotas. The AUP prohibits bypassing plan limits with extra accounts.
3. Record the Cloud name, API key and API secret from the Account/API Keys page only in the owner's password manager.
4. Separate development fixtures inside that account using server-generated public-ID prefixes and asset folders, for example `richtime/dev/…` and `richtime/prod/…`, plus explicit environment tags and test cleanup labels.
5. Namespaces, public-ID prefixes and tags are organization controls, not security isolation. Development, production and tests share the one account quota, backup storage, usage limits and availability.
6. Never copy production API secrets or real production assets into development fixtures. Use synthetic fixtures, separate cleanup procedures and owner-operated manual backups.
7. Configure fixed approved folders and public-ID prefixes rather than relying on client names. Do not create an unsigned preset.
8. Configure approved image formats and size/dimension limits in server code/provider restrictions where supported. Do not enable remote fetch, unrestricted transformations, or paid add-ons.
9. Use signed, overwrite-disabled upload parameters. Do not disable existing provider backup/versioning or change external backup settings as a quota workaround.
10. Verify the Console Usage Limits page: image resolution, upload size, Admin API request limits, number of users and product environments.
11. Set only deployment-specific Convex environment values. Fixed formats, dimensions, TTL policy and transformation allowlists remain reviewed code constants unless a real environment-specific requirement is approved.

## Required environment variables

Set in Convex deployment environment only:

| Variable                   | Example                           | Required |
| -------------------------- | --------------------------------- | -------- |
| `CLOUDINARY_CLOUD_NAME`    | `owner-cloud-name`                | yes      |
| `CLOUDINARY_API_KEY`       | numeric API key                   | yes      |
| `CLOUDINARY_API_SECRET`    | secret                            | yes      |
| `CLOUDINARY_UPLOAD_FOLDER` | `richtime/dev` or `richtime/prod` | yes      |

Fixed application policies belong in reviewed code: 10-minute application ticket TTL, 1-hour provider signature validity, unique public-ID format, overwrite false, allowed formats, maximum image bytes/dimensions, strict transformation allowlist and bounded cleanup limits. These are not expected per-deployment environment variables.

Never place `CLOUDINARY_API_SECRET`, private admin credentials or signed tokens in `VITE_*`, source, logs or documentation. The cloud name and API key may be returned to the browser only as part of an authenticated signed-upload response; the API secret remains Convex-only.

For `.env.example`, use placeholder comments only. There is no need for a `CLOUDINARY_URL` secret variable in application code.

## Backup and restoration

Before production launch:

1. Export the full Convex database and a manifest of every publicId, version and attachment reference.
2. Download Cloudinary originals and required provider metadata using the owner-operated account tools/API.
3. Keep an encrypted owner-controlled manual archive outside Cloudinary.
4. Restore to a disposable isolated environment.
5. Verify IDs, widths/heights/formats, public URLs, primary/sort order and public publication of a representative 1% sample plus critical records.
6. Reconcile missing/extra assets and document any gap.
7. Sign a manual acceptance only after restoration proof is complete.

## Live smoke completion

The owner-confirmed development smoke cycle completed on 2026-12-12:

- one 32×32 synthetic WebP asset was reconciled by exact provider public ID;
- the provider Admin API returned HTTP 404 after deletion;
- Convex media lifecycle reached `deleted`;
- the deletion request reached `completed`;
- a scheduled deletion execution reached `kind: success`;
- the earlier internal-lifecycle authentication failure was fixed; internal
  reconciliation/deletion actions no longer require a browser owner session;
- the temporary development panel was removed;
- no new upload or unrelated provider asset was deleted.

The live audit retains the lifecycle records but not credentials or signed
upload parameters.

## Security constraints

- `requireAdmin` remains mandatory for authorization, finalization and deletion.
- Never rely on route guards or hidden UI.
- Never sign client-supplied parameters or accept a client public ID.
- Never use unsigned presets.
- Never expose the API secret or unrestricted Cloudinary Admin API credentials.
- Never permit remote fetch or arbitrary public URL upload through the application.
- Never allow `eval`, unbounded transformations, overlays or paid add-ons.
- Verify format, resource type, dimensions, byte size, folder, public ID, version and trusted provider metadata.
- Consume authorization once, enforce expiry and maintain replay protection.
- Bound all upload, delete and cleanup operations and apply rate limits.
- Recheck references before deletion.
- Preserve the existing compact summary/projection publication integrity and public query behavior.

## Phase 06.3 measured image policy

The browser pipeline uses native Canvas and `createImageBitmap`, with
`imageOrientation: from-image`; it re-encodes JPEG/PNG/WebP inputs to remove
EXIF/GPS metadata. The initial long edge is 1,600 px, source bytes are capped at
15 MiB, output bytes at 500 KiB and decoded dimensions at 4,096 px. Meaningful
alpha remains PNG. Opaque JPEG input remains JPEG, while opaque PNG/WebP uses
WebP at quality 0.86. A browser that returns a non-matching canvas encoding
falls back to PNG for transparency or JPEG for opaque pixels. PNG/WebP/JPEG
encoding and decode failures are explicit Arabic errors; pre-aborted uploads
reject with `AbortError`.

The 06.3 browser fixtures were synthetic and not uploaded. WebP/JPEG/PNG
outputs from Edge:

| Fixture                    |           Input |          Output |         Ratio |
| -------------------------- | --------------: | --------------: | ------------: |
| Photograph 1800x1200       | JPEG, 478,896 B | JPEG, 201,547 B | 57.9% smaller |
| Detailed texture 2000x1000 |  PNG, 175,617 B |   PNG, 67,211 B | 61.7% smaller |
| Text 1600x900              |   PNG, 53,472 B |  WebP, 14,270 B | 73.2% smaller |
| Transparency 1000x1400     |   PNG, 52,511 B |   PNG, 52,511 B |          0.0% |
| Portrait 600x1800          |  JPEG, 46,128 B |  JPEG, 12,415 B | 73.1% smaller |

The old detailed-texture WebP candidate was 336,628 B. The smallest compliant
candidate is now 67,211 B PNG, 80.0% smaller than the old result and 61.7%
smaller than its PNG source. This controlled check did not reduce dimensions or
quality silently. The five-sample mean is approximately 45.9 KiB and the
median is approximately 15.7 KiB. These synthetic Edge measurements are
non-representative examples, not real catalog averages.

## 10.3B local fixture measurement (zero-additional-credit)

Measured through the browser pipeline (`prepareImage`) against representative synthetic local fixtures. Nothing was uploaded, no Cloudinary transformation or derivative was created, and these fixtures are planning inputs only — not real catalog averages:

| Fixture                    | Input           | Output    | Smaller | Format |
| -------------------------- | --------------- | --------- | ------- | ------ |
| Photograph 1800×1200       | JPEG, 478,896 B | 130,826 B | 72.7%   | WebP   |
| Detailed texture 2000×1000 | PNG, 175,617 B  | 67,211 B  | 61.8%   | PNG    |
| Text 1600×900              | PNG, 53,472 B   | 14,270 B  | 73.2%   | WebP   |
| Transparency 1000×1400     | PNG, 52,511 B   | 16,084 B  | 69.4%   | WebP   |
| Portrait 600×1800          | JPEG, 46,128 B  | 6,688 B   | 85.5%   | WebP   |

All outputs are at or below the 250 KiB preferred target and the 500 KiB hard cap; the decoded long edge stays at 1,600 px and EXIF orientation is normalized with metadata stripped. The previously unreachable staged downscale fallback now runs when every candidate exceeds 500 KiB. Loading behavior was verified by DOM checks: the home banner is the only eager/high image on home (listing grids reduced from 4+4 to 0), category/search/offers first cards at 1, favorites first 2, detail main image priority, and all non-critical images remain `loading="lazy"` with `fetchPriority="auto"`. No `sizes` attribute is rendered without a matching `srcset`.

## ProductImage delivery component

`src/components/media/product-image.tsx` exposes `ProductImage` with
`src`, Arabic `alt`, `width`, `height`, `priority`,
`className`, `fallbackLabel` and `cloudName`. It uses a fixed
`aspect-ratio`, explicit dimensions, `loading=lazy` by default,
`loading=eager` only with `priority`, `decoding=async`, a design-system
Skeleton and a light/dark muted fallback. Invalid/missing URLs show an
accessible fallback rather than rendering an external or transformed URL.

Delivery URLs must use HTTPS on `res.cloudinary.com`, an exact cloud name
when supplied, `/image/upload/v<version>/...`, and no query, fragment or
arbitrary transformation segment. The existing `secureUrl` and
`thumbnailUrl` metadata shape remains unchanged.

## Capacity update

Using only the synthetic 45.9 KiB mean as a non-representative planning example:

| Images | Original storage | 25% cached derivative estimate |
| -----: | ---------------: | -----------------------------: |
| 15,000 |         0.66 GiB |                       0.82 GiB |
| 20,000 |         0.88 GiB |                       1.09 GiB |
| 30,000 |         1.31 GiB |                       1.64 GiB |

These values must not be used as a real catalog average. Use the existing
250 KiB/500 KiB scenarios for risk buffers. The meters remain separate:

- **Stored assets:** a live snapshot of originals and cached derivatives;
  stored asset counts do not reset monthly.
- **Upload processing:** 15/20/30 credits are planning units for 15k/20k/30k
  uploads occurring in one rolling 30-day period, separate from live storage.
- **Derived transformations:** a bounded 320 px thumbnail can create up to
  15/20/30 distinct first-request transformation credits for 15k/20k/30k
  assets, but repeated cached delivery creates no additional unit. No eager
  derivative or responsive-DPR matrix is enabled.
- **Bandwidth:** image requests remain a separate rolling 30-day meter and
  cannot be inferred from assets or uploads. Browser/CDN caching reduces it
  but is not a capacity guarantee.

At 70%, 80% and 90% of the 25-credit pool, the owner manually records storage,
rolling 30-day bandwidth, transformations and upload processing in the
Cloudinary Console. Threshold counts are approximately 17.5, 20.0 and 22.5
credits. A credit can be exhausted by one of the pooled meters before the
others; conversion of 30-day usage remains provider-accounting data, not an
application estimate.

## Manual backup and recovery

Do not run real backup, restore or deletion in 06.3.

1. Export the original Cloudinary asset files and provider metadata in an
   owner-controlled encrypted archive. Record cloud name, public ID, asset ID,
   version, folder, format, bytes, dimensions and secure URL.
2. Export a Convex database backup and a manifest joining every media asset to
   product/category/settings reference, primary/sort state and publication state.
3. Verify archive counts, checksums and a 1% representative sample plus every
   critical primary image. Keep a missing/extra reconciliation report.
4. Restore the database first in a disposable environment, then restore assets
   with a documented public-ID remap if provider identifiers changed.
5. Reconcile Cloudinary/provider IDs and Convex `mediaAssets` by exact owned
   namespace. Update only bounded reference manifests; keep unpublished records
   out of public reads until integrity is verified.
6. Verify each primary image, product sort order and detail/card URL, and compare
   published record counts before changing publication.
7. Missing assets remain explicit fallbacks; never fabricate URLs or silently
   publish a product with an invalid primary image.

A provider-backed restoration rehearsal, checksum verification and owner
acceptance remain production prerequisites. No lightweight utility is added
because account export and authenticated provider reconciliation remain
owner-operated; local synthetic fixtures validate the 06.3 component and URL
guards only.
