import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { getDocumentSize } from "convex/values";

export function distribution(values) {
  const ordered = values.toSorted((a, b) => a - b);
  const n = ordered.length;
  assert.ok(n > 0);
  const total = ordered.reduce((a, b) => a + b, 0);
  return {
    n,
    min: ordered[0],
    median: (ordered[Math.floor((n - 1) / 2)] + ordered[Math.floor(n / 2)]) / 2,
    mean: total / n,
    p95: ordered[Math.ceil(n * 0.95) - 1],
    max: ordered.at(-1),
    total,
  };
}

export function describeDocuments(rows, categories) {
  const json = (r) => Buffer.byteLength(JSON.stringify(r));
  const visible = (r) =>
    r.isActive && categories.some((c) => c._id === r.categoryId && c.isActive);
  const count = (select) => rows.filter(select).length;
  const images = rows.flatMap((r) => r.images);
  assert.equal(rows.length, 5000);
  assert.equal(images.length, 15000);
  assert.equal(new Set(rows.map((r) => r.slug)).size, 5000);
  assert.equal(new Set(rows.map((r) => r._id)).size, 5000);
  assert.ok(rows.every((r) => r.isPublished === visible(r)));
  const lengths = rows.map((r) => Array.from(r.description).length);
  return {
    products: rows.length,
    imageReferences: images.length,
    thumbnails: images.filter((i) => i.thumbnailUrl).length,
    rowsWithThumbnails: count((r) => r.images.some((i) => i.thumbnailUrl)),
    active: count((r) => r.isActive),
    eligible: count(visible),
    offers: count((r) => r.isOffer),
    visibleOffers: count((r) => visible(r) && r.isOffer),
    outOfStock: count((r) => !r.stock),
    visibleOutOfStock: count((r) => visible(r) && !r.stock),
    oldPrice: count((r) => r.oldPrice !== undefined),
    amazon: count((r) => r.amazonUrl),
    jumia: count((r) => r.jumiaUrl),
    bothLinks: count((r) => r.amazonUrl && r.jumiaUrl),
    categories: categories.map((c) => {
      const group = rows.filter((r) => r.categoryId === c._id);
      return {
        slug: c.slug,
        active: c.isActive,
        products: group.length,
        visible: group.filter(visible).length,
        visibleOffers: group.filter((r) => visible(r) && r.isOffer).length,
      };
    }),
    jsonBytes: distribution(rows.map(json)),
    convexValueBytes: distribution(rows.map((r) => getDocumentSize(r))),
    jsonByGallery: Array.from({ length: 6 }, (_, n) =>
      distribution(rows.filter((r) => r.images.length === n + 1).map(json)),
    ),
    descriptionCodePoints: distribution(lengths),
    descriptionBands: [
      [0, 249],
      [250, 999],
      [1000, 4499],
      [4500, 5000],
    ].map(([min, max]) => {
      const group = rows.filter(
        (_, i) => lengths[i] >= min && lengths[i] <= max,
      );
      return {
        min,
        max,
        jsonBytes: group.length ? distribution(group.map(json)) : null,
        meanDescriptionUtf8Bytes: group.length
          ? group.reduce(
              (sum, r) => sum + Buffer.byteLength(r.description),
              0,
            ) / group.length
          : null,
      };
    }),
  };
}
