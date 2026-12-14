# 07.4C owner-operated live check

## Acceptance (2026-12-13)

Owner-operated verification passed 13/13. Upload and draft persistence,
editing, reorder, publication, live stock/price edit, unpublish and deletion
all passed. Cleanup reached zero references and completed deletion requests;
exact Cloudinary lookups for both originals returned 404. The live signature
401 was resolved by signing the exact browser `public_id` suffix while
preserving the full public ID in Convex. Availability is stock-based and
independent of optional purchase links.

Use the linked **local** Richtime instance and its development Cloudinary
folder only. This check uses real upload and deletion
requests. Keep billing disabled. Never paste account identifiers, credentials,
private URLs or raw logs into the report.

1. Open the [local editor](http://localhost:5173/admin/products/new) and sign
   in as the provisioned administrator. Check the Convex dashboard target
   matches the running local instance on port 3210. Keep that process running
   for cleanup. If you cannot confirm the target or development folder, stop.
2. Create **one** disposable draft. Use `اختبار مؤقت 074C`, a visible settled
   category, description `منتج تجريبي للحذف`, EGP `12.34`, stock `2`, and an
   unused slug such as `test-074c-local`. Leave purchase links empty.
   Choose [A, blue circle](../tests/fixtures/owner-product/test-A.png) and
   [B, orange square](../tests/fixtures/owner-product/test-B.png) from
   `tests/fixtures/owner-product`. Wait for both checks to finish, set A
   first and primary, then select «حفظ المسودة». Keep the edit link and
   actual slug privately. Reopen that same link after any interruption.
3. In the local Convex dashboard, verify the draft and summary are unpublished,
   with no grant. Match both attached media rows to this product, each with
   reference count one. Privately note the two exact public IDs and verify
   both originals in the Cloudinary Media Library before proceeding.
4. Move B first, mark it primary and change the price to `11.25`. Save and
   refresh. Expect B then A, only B primary, and price 1125 piastres. Neither
   asset should be deleted by reordering. Check that unsaved edits block
   publication and deletion.
5. Cancel the first publish confirmation. Then select «نشر المنتج» and
   confirm. In the local dashboard run only the public query
   `products:getBySlug` with `{"slug":"test-074c-local"}`, substituting the
   actual slug. Expect two images in order and one matching publication grant.
   The storefront detail page is still a placeholder.
6. Set stock to zero, confirm the live edit and repeat the query. Expect a
   visible product marked unavailable with no purchase URLs. Select
   «إلغاء النشر» and confirm. Expect a null query result, no grant and both
   images still attached.
7. Cancel a deletion once. Recheck the unique test name, then confirm
   «حذف المنتج» for this record only. Verify the product, summary and grant
   are absent. Confirm two matching `mediaDeletionRequests` reach
   `completed` and both `mediaAssets` reach `deleted` with zero references.
   Refresh Cloudinary and search each exact public ID in the same environment.
   Both originals must be absent. Cached image URLs cannot establish deletion.
8. If any check fails, stop and record the failed step. Do not create a second
   product, reset data or manually delete unrelated assets. Provider retries
   are five minutes apart, up to three attempts. Report only step results
   and sanitized error codes. Pending or failed cleanup is not a pass.

Saved-product deletion queues cleanup immediately. The 24-hour grace applies
only to temporary uploads left unattached. Active connected editors refresh
protection for verified temporary images. A suspended or offline tab cannot
guarantee renewal. Save the draft before leaving it unattended.
