import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { searchCases } from "./dataset.mjs";

const latest = "products:listLatest";
const offers = "products:listOffers";
const byCategory = "products:listByCategory";
const search = "products:searchByName";
const sizes = [20, 40];
const repeats = 5;
const searchLimit =
  /SearchTooMany|(?:search|full.text).{0,100}(?:result limit|too many|1,?024)|(?:too many|1,?024).{0,100}(?:search|full.text)/i;
const jsonBytes = (value) => Buffer.byteLength(JSON.stringify(value));
const round = (n) => Number(n.toFixed(3));
const paging = (numItems, cursor = null) => ({ numItems, cursor });
const defined = (obj) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));

function categoryDTO(c) {
  return defined({
    id: c._id,
    name: c.name,
    slug: c.slug,
    icon: c.icon,
    sortOrder: c.sortOrder,
  });
}

function core(p) {
  return defined({
    id: p._id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    oldPrice: p.oldPrice,
    available: p.stock > 0,
    isOffer: p.isOffer,
  });
}

function cardDTO(p) {
  const image = p.images.find((i) => i.isPrimary);
  assert.ok(image, `Eligible fixture ${p.slug} has no primary image`);
  return defined({
    ...core(p),
    thumbnailUrl: image.thumbnailUrl ?? image.secureUrl,
    imageAlt: image.alt,
  });
}

function detailDTO(p, c) {
  return defined({
    ...core(p),
    category: categoryDTO(c),
    description: p.description,
    stock: p.stock,
    colors: p.colors,
    images: p.images
      .toSorted((a, b) => a.sortOrder - b.sortOrder)
      .map((i) =>
        defined({ url: i.secureUrl, alt: i.alt, isPrimary: i.isPrimary }),
      ),
    amazonUrl: p.stock > 0 ? p.amazonUrl : undefined,
    jumiaUrl: p.stock > 0 ? p.jumiaUrl : undefined,
  });
}

function settingsDTO(s) {
  return (
    s &&
    defined({
      bannerTitle: s.bannerTitle,
      bannerImageUrl: s.bannerImage?.secureUrl,
      bannerAlt: s.bannerImage?.alt,
      phone: s.phone,
      whatsappNumber: s.whatsappNumber,
      email: s.email,
      socialLinks: s.socialLinks,
    })
  );
}

function pageMeta(result, maximumItems) {
  assert.ok(
    Array.isArray(result.page) && result.page.length <= maximumItems,
    "Page exceeds its stable range",
  );
  assert.equal(typeof result.isDone, "boolean");
  assert.equal(typeof result.continueCursor, "string");
  assert.ok(
    result.isDone || result.continueCursor.length,
    "Nonterminal page without a cursor",
  );
  assert.ok(
    result.splitCursor == null || typeof result.splitCursor === "string",
  );
  assert.ok(
    [undefined, null, "SplitRecommended", "SplitRequired"].includes(
      result.pageStatus,
    ),
  );
  const { page, isDone, continueCursor, splitCursor, pageStatus, ...extra } =
    result;
  assert.deepEqual(extra, {}, "Unexpected public page fields");
  return defined({
    items: page.length,
    isDone,
    continueCursorBytes: Buffer.byteLength(continueCursor),
    splitCursorBytes:
      splitCursor == null ? splitCursor : Buffer.byteLength(splitCursor),
    pageStatus,
  });
}

export async function measureQueries({
  query,
  rows,
  categories,
  settings,
  recordCase,
  detailSlug,
  paired = false,
}) {
  const categoryById = new Map(categories.map((c) => [c._id, c]));
  const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));
  const index = new Map(rows.map((p, i) => [p._id, i]));
  assert.equal(index.size, rows.length, "Duplicate fixture product ID");
  assert.equal(
    categoryById.size,
    categories.length,
    "Duplicate fixture category ID",
  );
  assert.equal(
    categoryBySlug.size,
    categories.length,
    "Duplicate fixture category slug",
  );
  assert.ok(
    categories.every((c) => c.syncCursor === undefined && c.slug !== "offers"),
    "Stable fixture must have settled, real categories",
  );
  assert.ok(
    rows.every(
      (p) =>
        typeof p._id === "string" &&
        Number.isFinite(p._creationTime) &&
        categoryById.has(p.categoryId),
    ),
    "Expected complete inserted product documents",
  );

  // Never use the materialized publication flag or public results as the oracle.
  const eligible = (p) => p.isActive && categoryById.get(p.categoryId).isActive;
  const visible = rows
    .filter(eligible)
    .sort((a, b) => b._creationTime - a._creationTime);
  const summaries = new Map(visible.map((p) => [p._id, cardDTO(p)]));
  const active = categories
    .filter((c) => c.isActive)
    .sort(
      (a, b) => a.sortOrder - b.sortOrder || a._creationTime - b._creationTime,
    );
  const ranges = new Map(
    categories.map((c) => [
      c._id,
      visible.filter((p) => p.categoryId === c._id),
    ]),
  );
  const largest = active.reduce((a, b) =>
    ranges.get(a._id).length >= ranges.get(b._id).length ? a : b,
  );
  const peers = ranges.get(largest._id).slice(0, 8);
  const source = peers[0];
  const hidden = [
    rows.find((p) => !p.isActive && categoryById.get(p.categoryId).isActive),
    rows.find((p) => p.isActive && !categoryById.get(p.categoryId).isActive),
  ];
  assert.ok(
    source && hidden.every(Boolean),
    "Fixture requires a visible source, a draft, and a product in an inactive category",
  );

  const bytes = new Map(
    [...rows, ...categories, ...(settings ? [settings] : [])].map((doc) => [
      doc,
      jsonBytes(doc),
    ]),
  );
  const median = visible.toSorted((a, b) => bytes.get(a) - bytes.get(b))[
    Math.floor((visible.length - 1) / 2)
  ];
  const distance = (p) => Math.abs(bytes.get(p) - bytes.get(median));
  const typical = detailSlug
    ? visible.find((p) => p.slug === detailSlug)
    : (visible
        .filter((p) => p.images.length === 3)
        .sort((a, b) => distance(a) - distance(b))[0] ?? median);
  assert.ok(typical, "Missing paired product-detail input");
  const favorites = [
    ...new Set([
      ...hidden,
      ...active.map((c) => ranges.get(c._id)[0]).filter(Boolean),
      ...visible,
    ]),
  ].slice(0, 20);
  assert.equal(
    favorites.length,
    20,
    "Fixture must exercise the favorites input bound",
  );

  // Count logical full-document loads for an executed handler, not engine I/O or cache hits.
  function estimate(products = [], categoriesRead = [], settingsRead = []) {
    const loaded = new Set(categoriesRead.map((c) => c._id));
    const additional = [
      ...new Set(products.filter(eligible).map((p) => p.categoryId)),
    ].filter((id) => !loaded.has(id));
    const allCategories = [
      ...categoriesRead,
      ...additional.map((id) => categoryById.get(id)),
    ];
    const sum = (docs) => docs.reduce((n, d) => n + bytes.get(d), 0);
    const productJsonBytes = sum(products),
      categoryJsonBytes = sum(allCategories);
    return {
      productReads: products.length,
      categoryReads: allCategories.length,
      additionalCategoryReads: additional.length,
      settingsReads: settingsRead.length,
      productJsonBytes,
      categoryJsonBytes,
      documentJsonBytes: settingsRead.includes(undefined)
        ? null
        : productJsonBytes + categoryJsonBytes + sum(settingsRead),
    };
  }

  function cards(dtos, categorySlug) {
    assert.ok(Array.isArray(dtos));
    const ids = new Set();
    return dtos.map((dto) => {
      assert.ok(!ids.has(dto.id), "Duplicate card on one page");
      ids.add(dto.id);
      assert.ok(
        summaries.has(dto.id),
        "Public response contains a hidden or unknown product",
      );
      const p = rows[index.get(dto.id)];
      if (categorySlug !== undefined)
        assert.equal(
          categoryById.get(p.categoryId).slug,
          categorySlug,
          "Category filter leaked another category",
        );
      assert.deepEqual(
        dto,
        summaries.get(dto.id),
        `Card fields or image reference differ for ${p.slug}`,
      );
      return p;
    });
  }

  function ordered(docs, range, start, label) {
    for (const [i, p] of docs.entries()) {
      const expected = range[start + i];
      // If timestamps tie, membership and descending creation time are contractual, not fixture-index tie order.
      assert.ok(
        expected &&
          (p === expected ||
            (p._creationTime === expected._creationTime && range.includes(p))),
        `${label}: wrong product/order at ${start + i}`,
      );
    }
  }

  const samples = [],
    traversals = [],
    relevance = [],
    rejected = [];
  async function sample(path, args, inspect, label) {
    const elapsed = [];
    const repeatBytes = [];
    let first;
    for (let i = 0; i <= repeats; i++) {
      const start = performance.now();
      const result = await query(path, args);
      elapsed.push(performance.now() - start);
      const estimated = inspect(result);
      const dtoBytes = jsonBytes(result);
      if (!i)
        first = defined({
          path,
          label,
          size: args.paginationOpts?.numItems,
          dtoBytes,
          returned: args.paginationOpts
            ? result.page.length
            : Array.isArray(result)
              ? result.length
              : Number(result !== null),
          page: args.paginationOpts
            ? pageMeta(result, args.paginationOpts.numItems)
            : undefined,
          estimated,
        });
      else repeatBytes.push(dtoBytes);
    }
    const [firstMs, ...rest] = elapsed;
    rest.sort((a, b) => a - b);
    samples.push({
      ...first,
      ...(repeatBytes.some((n) => n !== first.dtoBytes) && {
        repeatDtoBytesRange: [
          Math.min(...repeatBytes),
          Math.max(...repeatBytes),
        ],
      }),
      firstMs: round(firstMs),
      repeatMedianMs: round(rest[Math.ceil(rest.length / 2) - 1]),
      repeatP95Ms: round(rest[Math.ceil(rest.length * 0.95) - 1]),
    });
    await recordCase?.({ path, args });
  }

  const cohorts = searchCases.filter((c) => c.kind === "cohort");
  assert.equal(
    cohorts.length,
    1,
    "Expected exactly one controlled search traversal cohort",
  );
  const cohort = cohorts[0];
  const searchArgs = (c) =>
    defined({ text: c.text, categorySlug: c.categorySlug });
  const listings = [
    { path: latest, args: {}, range: visible },
    { path: offers, args: {}, range: visible.filter((p) => p.isOffer) },
    ...categories.map((c) => ({
      path: byCategory,
      args: { slug: c.slug },
      range: ranges.get(c._id),
      category: c,
    })),
  ];

  await sample("categories:listPublic", {}, (result) => {
    const candidates = active.slice(0, 100);
    assert.deepEqual(result, candidates.map(categoryDTO));
    return estimate([], candidates);
  });
  await sample(
    "categories:getBySlug",
    { slug: largest.slug },
    (result) => {
      assert.deepEqual(
        result,
        defined({
          ...categoryDTO(largest),
          description: largest.description,
          imageUrl: largest.image?.secureUrl,
        }),
      );
      return estimate([], [largest]);
    },
    largest.slug,
  );
  await sample(
    "products:getBySlug",
    { slug: typical.slug },
    (result) => {
      assert.deepEqual(
        result,
        detailDTO(typical, categoryById.get(typical.categoryId)),
      );
      return estimate([typical]);
    },
    "near median eligible JSON bytes; prefer three images",
  );
  await sample("products:listRelated", { id: source._id }, (result) => {
    assert.deepEqual(
      result,
      peers
        .filter((p) => p._id !== source._id)
        .slice(0, 4)
        .map((p) => summaries.get(p._id)),
    );
    return estimate([source, ...peers]);
  });
  await sample(
    "products:getByIds",
    { ids: favorites.map((p) => p._id) },
    (result) => {
      assert.deepEqual(
        result,
        favorites.filter(eligible).map((p) => summaries.get(p._id)),
      );
      return estimate(favorites);
    },
    "20 distinct, including both hidden classes",
  );
  await sample("settings:getPublic", {}, (result) => {
    if (settings !== undefined) assert.deepEqual(result, settingsDTO(settings));
    else if (result !== null) {
      const {
        bannerTitle,
        bannerImageUrl,
        bannerAlt,
        phone,
        whatsappNumber,
        email,
        socialLinks,
        ...extra
      } = result;
      assert.deepEqual(extra, {});
      assert.ok(
        [
          bannerTitle,
          bannerImageUrl,
          bannerAlt,
          phone,
          whatsappNumber,
          email,
        ].every((v) => v === undefined || typeof v === "string"),
      );
      for (const link of socialLinks ?? [])
        assert.deepEqual(Object.keys(link).sort(), ["label", "url"]);
    }
    return estimate([], [], result === null ? [] : [settings]);
  });

  for (const size of sizes) {
    for (const { path, args, range, category } of [
      ...listings.filter((l) => !l.category || l.category === largest),
      {
        path: search,
        args: searchArgs(cohort),
        category: categoryBySlug.get(cohort.categorySlug),
      },
    ]) {
      await sample(
        path,
        { ...args, paginationOpts: paging(size) },
        (result) => {
          pageMeta(result, size);
          const docs = cards(result.page, category?.slug);
          if (range) ordered(docs, range, 0, path);
          return estimate(docs, category ? [category] : []);
        },
        path === search ? cohort.label : category?.slug,
      );
    }
  }

  let wideEnd;
  async function walk({ path, args, range, category, test }, size) {
    const ids = new Set(),
      cursors = new Set(),
      pageLengths = {},
      statuses = {};
    let cursor = null,
      pages = 0,
      emptyNonterminal = 0,
      splits = 0,
      dtoBytes = 0,
      estimatedDocJsonBytes = 0,
      additionalCategoryReads = 0,
      peakPage,
      last,
      limitError;
    const scope = args.slug ?? args.categorySlug;
    for (;;) {
      assert.ok(
        pages < rows.length + 2,
        `${path}: no terminal page within fixture bound`,
      );
      let result;
      try {
        result = await query(path, {
          ...args,
          paginationOpts: paging(size, cursor),
        });
      } catch (err) {
        // Only classify an identified engine search limit; never swallow other failures.
        const message = String(err?.message ?? err);
        if (test?.kind !== "limit" || !searchLimit.test(message)) throw err;
        limitError = message
          .split("\n")
          .find((line) => searchLimit.test(line))
          ?.slice(0, 200);
        break;
      }
      last = pageMeta(result, size);
      pages++;
      const docs = cards(result.page, scope);
      if (range) ordered(docs, range, ids.size, `${path} ${scope ?? ""}`);
      for (const p of docs) {
        assert.ok(!ids.has(p._id), `${path}: product repeated across pages`);
        ids.add(p._id);
      }
      if (path === latest && size === 40 && pages === 3)
        wideEnd = { cursor: result.continueCursor, items: ids.size };
      const estimated = estimate(docs, category ? [category] : []);
      const dto = jsonBytes(result);
      estimatedDocJsonBytes += estimated.documentJsonBytes;
      additionalCategoryReads += estimated.additionalCategoryReads;
      dtoBytes += dto;
      if (
        !peakPage ||
        estimated.documentJsonBytes > peakPage.estimatedDocJsonBytes
      )
        peakPage = {
          number: pages,
          items: docs.length,
          dtoBytes: dto,
          estimatedDocJsonBytes: estimated.documentJsonBytes,
        };
      pageLengths[docs.length] = (pageLengths[docs.length] ?? 0) + 1;
      const status = Object.hasOwn(result, "pageStatus")
        ? String(result.pageStatus)
        : "absent";
      statuses[status] = (statuses[status] ?? 0) + 1;
      if (result.splitCursor != null) splits++;
      if (last.isDone) break;
      if (!docs.length) emptyNonterminal++;
      assert.ok(
        !cursors.has(result.continueCursor),
        `${path}: continuation cursor repeated`,
      );
      cursors.add(result.continueCursor);
      cursor = result.continueCursor;
    }
    if (range) {
      assert.equal(
        ids.size,
        range.length,
        `${path} ${scope ?? ""}: incomplete traversal`,
      );
      if (category && !category.isActive)
        assert.ok(
          pages === 1 && last.isDone,
          "Inactive category must be terminal immediately",
        );
    }
    const fixtureIndices = paired ? [...ids].map((id) => index.get(id)) : [];
    const digest = (values) =>
      createHash("sha256").update(JSON.stringify(values)).digest("hex");
    const stats = defined({
      path,
      scope,
      size,
      pages,
      returned: ids.size,
      pageLengths,
      emptyNonterminal,
      statuses,
      splitCursors: splits,
      last,
      limitError,
      dtoBytes,
      estimatedDocJsonBytes,
      additionalCategoryReads,
      peakPage,
      ...(paired && {
        orderHash: digest(fixtureIndices),
        membershipHash: digest(fixtureIndices.toSorted((a, b) => a - b)),
      }),
    });
    return { ids, stats };
  }

  for (const listing of listings) {
    for (const size of sizes)
      traversals.push((await walk(listing, size)).stats);
  }
  assert.ok(wideEnd?.items > 64, "Fixture requires a wide latest range");
  const wide = await query(latest, {
    paginationOpts: { ...paging(20), endCursor: wideEnd.cursor },
  });
  const wideMeta = pageMeta(wide, wideEnd.items);
  const wideDocs = cards(wide.page);
  const wideCandidates = new Set(visible.slice(0, wideEnd.items));
  assert.ok(
    wideDocs.every(
      (p, i) =>
        wideCandidates.has(p) &&
        (!i || wideDocs[i - 1]._creationTime >= p._creationTime),
    ),
    "Wide endCursor returned an out-of-range or out-of-order product",
  );
  const wideRange = {
    path: latest,
    size: 20,
    targetItems: wideEnd.items,
    configuredMaximumRowsRead: 64,
    page: wideMeta,
    dtoBytes: jsonBytes(wide),
    estimated: estimate(wideDocs),
  };
  for (const test of searchCases) {
    const relevant = new Set();
    for (const i of test.expected) {
      assert.ok(
        Number.isInteger(i) && rows[i],
        `Invalid fixture judgment for ${test.label}`,
      );
      const p = rows[i];
      if (
        eligible(p) &&
        (test.categorySlug === undefined ||
          categoryById.get(p.categoryId).slug === test.categorySlug)
      )
        relevant.add(p._id);
    }
    if (test === cohort)
      assert.ok(
        relevant.size >= 50 && relevant.size <= 100,
        "Expected 50-100 independently visible cohort members",
      );
    for (const size of sizes) {
      const { ids, stats } = await walk(
        {
          path: search,
          args: searchArgs(test),
          category: categoryBySlug.get(test.categorySlug),
          test,
        },
        size,
      );
      if (test === cohort) {
        assert.deepEqual(ids, relevant, "Exact cohort membership (unordered)");
        assert.ok(
          stats.pages > 1 && stats.last.isDone,
          "Search cohort must traverse multiple pages to exhaustion",
        );
      }
      if (test.kind === "hidden" || test.kind === "empty")
        assert.equal(ids.size, 0, `${test.label}: expected no public matches`);
      const ordered = [...ids],
        top = ordered.slice(0, 5),
        topHits = top.filter((id) => relevant.has(id)).length;
      const ranks = new Map(ordered.map((id, i) => [id, i + 1]));
      const found = ordered.filter((id) => relevant.has(id));
      relevance.push(
        defined({
          label: test.label,
          text: test.text,
          kind: test.kind,
          categorySlug: test.categorySlug,
          size,
          expected: relevant.size,
          matched: found.length,
          recall: relevant.size ? round(found.length / relevant.size) : null,
          returned: ids.size,
          pages: stats.pages,
          isDone: stats.last?.isDone ?? false,
          limitError: stats.limitError,
          firstRelevantRank: found.length ? ranks.get(found[0]) : null,
          lastRelevantRank: found.length ? ranks.get(found.at(-1)) : null,
          expectedRanks:
            relevant.size <= 10
              ? [...relevant].map((id) => ({
                  index: index.get(id),
                  rank: ranks.get(id) ?? null,
                }))
              : undefined,
          top5Indices: top.map((id) => index.get(id)),
          ...(paired && {
            orderHash: stats.orderHash,
            membershipHash: stats.membershipHash,
          }),
          precisionAt5: round(topHits / 5),
          precisionAmongReturnedTop5: top.length
            ? round(topHits / top.length)
            : null,
        }),
      );
      if (test === cohort || test.kind === "limit")
        traversals.push({ ...stats, label: test.label });
    }
  }

  for (const p of hidden) {
    assert.equal(await query("products:getBySlug", { slug: p.slug }), null);
    assert.deepEqual(await query("products:listRelated", { id: p._id }), []);
  }
  for (const slug of ["invalid slug", "absent-fixture-product"])
    assert.equal(await query("products:getBySlug", { slug }), null);
  const zero =
    visible.find((p) => p.stock === 0 && (p.amazonUrl || p.jumiaUrl)) ??
    visible.find((p) => p.stock === 0);
  assert.ok(zero, "Zero-stock fixture missing");
  assert.deepEqual(
    await query("products:getBySlug", { slug: zero.slug }),
    detailDTO(zero, categoryById.get(zero.categoryId)),
  );
  assert.deepEqual(
    await query("products:getByIds", {
      ids: [source._id, hidden[0]._id, source._id, hidden[1]._id],
    }),
    [summaries.get(source._id)],
  );
  for (const slug of [
    ...categories.filter((c) => !c.isActive).map((c) => c.slug),
    "offers",
    "invalid slug",
    "absent-fixture-category",
  ]) {
    assert.equal(await query("categories:getBySlug", { slug }), null);
    for (const [path, args] of [
      [byCategory, { slug }],
      [search, { text: cohort.text, categorySlug: slug }],
    ]) {
      const result = await query(path, { ...args, paginationOpts: paging(20) });
      assert.ok(
        pageMeta(result, 20).isDone && result.page.length === 0,
        `${path}: expected an inaccessible scope to be terminal and empty`,
      );
    }
  }
  async function invalid(path, args, label, pattern) {
    await assert.rejects(
      async () => query(path, args),
      (err) =>
        pattern.test(
          `${err?.message ?? err} ${JSON.stringify(err?.data ?? err?.errorData ?? "")}`,
        ),
      `${path}: ${label}`,
    );
    rejected.push({ path, label });
  }
  for (const [path, args] of [
    [latest, {}],
    [offers, {}],
    [byCategory, { slug: largest.slug }],
    [search, searchArgs(cohort)],
  ]) {
    for (const n of [0, -1, 1.5, 41])
      await invalid(
        path,
        { ...args, paginationOpts: paging(n) },
        `page size ${n}`,
        /PAGE_SIZE/,
      );
    await invalid(
      path,
      { ...args, paginationOpts: paging(20, "not-a-cursor") },
      "malformed cursor",
      /cursor|pagination/i,
    );
  }
  await invalid(
    "products:getByIds",
    { ids: Array(21).fill(source._id) },
    "21 inputs before deduplication",
    /FAVORITES_LIMIT/,
  );
  await invalid(
    "products:getByIds",
    { ids: ["not-an-id"] },
    "malformed ID",
    /validat|v\.id|invalid.*id/i,
  );
  await invalid(
    "products:listRelated",
    { id: largest._id },
    "wrong-table ID",
    /validat|v\.id|invalid.*id/i,
  );
  await invalid(
    search,
    { text: "x".repeat(151), paginationOpts: paging(20) },
    "151 code points",
    /SEARCH_LENGTH/,
  );
  await invalid(
    search,
    { text: Array(17).fill("x").join(" "), paginationOpts: paging(20) },
    "17 normalized terms",
    /SEARCH_TERMS/,
  );
  for (const text of [cohort.text.padEnd(150), Array(16).fill("x").join(" ")]) {
    const result = await query(search, { text, paginationOpts: paging(20) });
    pageMeta(result, 20);
    cards(result.page);
  }

  return {
    methodology: {
      latency: `Local public round trip, one first invocation for these arguments and ${repeats} sequential repeats; median/p95 use nearest rank on repeats. First is not necessarily cold; latency does not identify cache hits.`,
      bytes:
        "UTF-8 JSON of the decoded DTO including page metadata, excluding the HTTP envelope/headers. dtoBytes is the first response; repeatDtoBytesRange appears only if a repeat differs. Opaque cursors are reported by actual byte length, preserving absent/null/empty.",
      estimated:
        "Fixture document UTF-8 JSON per handler execution, not measured or billable I/O. Includes known full candidates, one category load per distinct eligible category per call, and any category already loaded by slug. Related counts the source plus up to eight scanned peers; favorites includes withheld documents. Paginated estimates exclude engine index scans, lookahead and cache behavior; for search or incomplete ranges only identified result documents are counted.",
      search:
        "1-based ranks, fixture indices in actual relevance order; precisionAt5 has fixed denominator 5. Long-token and broad-query recall are observations, not required misses, ranks or caps. The documented 1024 scan limit is not assumed to be a pagination ceiling.",
    },
    fixture: {
      products: rows.length,
      eligible: visible.length,
      categories: categories.length,
      activeCategories: active.length,
    },
    samples,
    traversals,
    wideRange,
    search: relevance,
    invalidArgs: rejected,
  };
}
