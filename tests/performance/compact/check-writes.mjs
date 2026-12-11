import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

const save = "catalog:saveProduct";
const firstPage = { numItems: 12, cursor: null };
const defined = (obj) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
const bySort = (a, b) => a.sortOrder - b.sortOrder;

function gallery(tag) {
  const image = (view, isPrimary, sortOrder) => ({
    publicId: `write-probe/${tag}/${view}`,
    secureUrl: `https://write-probe.invalid/${tag}/${view}.webp`,
    width: 640,
    height: 480,
    isPrimary,
    sortOrder,
  });
  return [
    image("back", false, 20),
    {
      ...image("front", true, 10),
      thumbnailUrl: `https://write-probe.invalid/${tag}/thumb.webp`,
      alt: `Fictional ${tag} front`,
    },
  ];
}

// These allowlists are an oracle over our inputs, not the compact documents or
// an earlier response. They also check omission (not null) of optional fields.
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
function card(p) {
  const image = p.images.find((i) => i.isPrimary);
  return defined({
    ...core(p),
    thumbnailUrl: image.thumbnailUrl ?? image.secureUrl,
    imageAlt: image.alt,
  });
}
function detail(p, c) {
  return defined({
    ...core(p),
    category: defined({
      id: c._id,
      slug: c.slug,
      name: c.name,
      sortOrder: c.sortOrder,
      icon: c.icon,
    }),
    colors: p.colors,
    description: p.description,
    stock: p.stock,
    images: p.images
      .toSorted(bySort)
      .map((i) =>
        defined({ url: i.secureUrl, alt: i.alt, isPrimary: i.isPrimary }),
      ),
    amazonUrl: p.stock > 0 ? p.amazonUrl : undefined,
    jumiaUrl: p.stock > 0 ? p.jumiaUrl : undefined,
  });
}

export async function checkWrites({
  admin,
  query,
  rows,
  categories,
  compact,
  legacyWrite,
  anonymousMutation,
  measure,
}) {
  const remove = compact
    ? "catalog:deleteProduct"
    : "baselineFixture:deleteProduct";
  const ambient = new Map(rows.map((p) => [p._id, p]));
  const scopes = new Map(categories.map((c) => [c._id, c]));
  const inactive = categories.find((c) => !c.isActive);
  assert(inactive, "The paired fixture needs a settled inactive category");
  const ownedCategories = [],
    products = [],
    measured = [],
    replays = [];
  const nonCardEdits = {},
    denied = [],
    rejected = [];
  let checkpoints = 0,
    a,
    b,
    older,
    probe,
    newer,
    remote,
    blocked;
  const docs = (ids) => admin("perfFixture:documents", { ids });
  const pairs = (ids) => admin("compactFixture:records", { ids });
  const pair = async (p) => (await pairs([p._id]))[0];
  const adversary = (name, args) => admin(`compactAdversary:${name}`, args);
  const read = (name, args) => query(`products:${name}`, args);
  const input = (p) => {
    const { _id, slug, deleted, ...data } = p;
    assert(_id && slug && !deleted);
    return data;
  };
  const visible = (p) =>
    !p.deleted &&
    p.isActive &&
    p.price >= 0 &&
    scopes.get(p.categoryId).isActive &&
    blocked !== p.categoryId;
  const names = new Set(),
    slugs = new Set();

  async function timed(label, path, args) {
    const result = await measure(label, path, args);
    measured.push(label);
    return result;
  }
  async function category(suffix, sortOrder) {
    const slug = `write-probe-${suffix}`;
    const data = {
      name: `Fictional section ${suffix}`,
      sortOrder,
      isActive: true,
    };
    const _id = await admin("catalog:saveCategory", { slug, data });
    const c = { _id, slug, ...data };
    ownedCategories.push(c);
    scopes.set(_id, c);
    return c;
  }
  async function create(tag, name, price, categoryId, measuredCreate = false) {
    const slug = `write-probe-${tag}`;
    const data = {
      categoryId,
      name,
      price,
      stock: 3,
      description: `Fictional ${tag} description`,
      colors: ["sand"],
      images: gallery(tag),
      amazonUrl: `https://www.amazon.eg/fictional-write-probe/${tag}`,
      jumiaUrl: `https://www.jumia.com.eg/fictional-write-probe/${tag}`,
      isOffer: true,
      isActive: true,
    };
    const args = { slug, data };
    const _id = measuredCreate
      ? await timed("create", save, args)
      : await admin(save, args);
    const p = { _id, slug, ...data };
    products.push(p);
    return p;
  }

  async function page(name, args = {}, terminal = false) {
    const result = await read(name, { ...args, paginationOpts: firstPage });
    const { page, isDone, continueCursor, splitCursor, pageStatus, ...extra } =
      result;
    assert.deepEqual(extra, {}, `${name}: unexpected pagination fields`);
    assert(Array.isArray(page) && page.length <= firstPage.numItems);
    assert.equal(typeof isDone, "boolean");
    assert(
      typeof continueCursor === "string" && (isDone || continueCursor.length),
    );
    assert(splitCursor == null || typeof splitCursor === "string");
    assert(
      [undefined, null, "SplitRequired", "SplitRecommended"].includes(
        pageStatus,
      ),
    );
    if (terminal)
      assert(isDone, `${name}: bounded fixture range not exhausted`);
    return page;
  }

  // Four new products precede every stress row. Check the WHOLE returned DTO,
  // even for unrelated rows: filtering only on the probe ID would miss a stale
  // amount/image attached to another identity. Do not change any ambient row.
  async function inspect(label, focus = probe, withheld = null) {
    const live = products.filter(visible).toReversed();
    const cards = live.filter((p) => p !== withheld);
    for (const name of ["listLatest", "listOffers"]) {
      const expected = cards.filter((p) => name === "listLatest" || p.isOffer);
      const actual = await page(name);
      assert.deepEqual(
        actual.slice(0, expected.length),
        expected.map(card),
        `${label}: ${name}`,
      );
      const seen = new Set(expected.map((p) => p._id));
      let previous = Infinity;
      for (const dto of actual.slice(expected.length)) {
        const p = ambient.get(dto.id);
        assert(
          p && visible(p) && !seen.has(dto.id),
          `${label}: unexpected ${name} card`,
        );
        assert(
          p._creationTime <= previous && (name !== "listOffers" || p.isOffer),
        );
        previous = p._creationTime;
        seen.add(dto.id);
        assert.deepEqual(dto, card(p), `${label}: ${name} ambient DTO`);
      }
    }
    for (const c of [a, b, inactive]) {
      assert.deepEqual(
        await page("listByCategory", { slug: c.slug }, true),
        cards.filter((p) => p.categoryId === c._id).map(card),
        `${label}: category ${c.slug}`,
      );
    }
    for (const text of focus === probe ? names : [focus.name]) {
      for (const c of [null, a, b, inactive]) {
        assert.deepEqual(
          await page(
            "searchByName",
            defined({ text, categorySlug: c?.slug }),
            true,
          ),
          cards
            .filter((p) => p.name === text && (!c || p.categoryId === c._id))
            .map(card),
          `${label}: search ${text} in ${c?.slug ?? "all"}`,
        );
      }
    }
    // Details use the live canonical source, even when its old card is denied.
    for (const slug of focus === probe ? slugs : [focus.slug]) {
      const p = live.find((p) => p.slug === slug);
      assert.deepEqual(
        await read("getBySlug", { slug }),
        p ? detail(p, scopes.get(p.categoryId)) : null,
        `${label}: detail ${slug}`,
      );
    }
    const favorites = [older, probe, remote, older, newer, probe];
    assert.deepEqual(
      await read("getByIds", { ids: favorites.map((p) => p._id) }),
      [...new Set(favorites)].filter((p) => cards.includes(p)).map(card),
      `${label}: favorites order/deduplication`,
    );
    for (const p of products) {
      assert.deepEqual(
        await read("listRelated", { id: p._id }),
        cards.includes(p)
          ? cards
              .filter(
                (other) => other !== p && other.categoryId === p.categoryId,
              )
              .slice(0, 4)
              .map(card)
          : [],
        `${label}: related source/candidates for ${p.slug}`,
      );
    }
    checkpoints++;
  }

  let permanentId;
  async function projection() {
    const r = await pair(probe);
    if (probe.deleted) {
      assert.deepEqual(r, { summary: null, grant: null });
      return r;
    }
    assert(r.summary && r.summary.productId === probe._id);
    permanentId ??= r.summary._id;
    assert.equal(
      r.summary._id,
      permanentId,
      "Replaced the permanent summary row",
    );
    assert.equal(r.summary.categoryId, probe.categoryId);
    if (visible(probe)) {
      assert(r.grant && r.grant._id === r.summary.grantId);
      assert.equal(r.grant.productId, probe._id);
      assert.equal(r.grant.summaryId, permanentId);
    } else {
      assert.equal(r.grant, null);
      assert.equal(r.summary.grantId, undefined);
    }
    return r;
  }

  async function challenge(label, snapshot, current, borrowGrant = false) {
    assert.equal(snapshot._id, permanentId);
    assert(
      snapshot.grantId,
      `${label}: replay must be a previously granted snapshot`,
    );
    const variants = [["historical", snapshot]];
    if (borrowGrant && current.grant && current.grant._id !== snapshot.grantId)
      variants.push([
        "current-grant",
        { ...snapshot, grantId: current.grant._id },
      ]);
    try {
      for (const [kind, stale] of variants) {
        assert.equal(
          await adversary("replay", { id: probe._id, snapshot: stale }),
          permanentId,
        );
        // Read the bytes back; an inert/misaddressed fault must not pass the probe.
        assert.deepEqual((await pair(probe)).summary, stale);
        await inspect(`${label}:${kind}`, probe, probe);
        replays.push(`${label}:${kind}`);
      }
    } finally {
      await adversary("replay", { id: probe._id, snapshot: current.summary });
    }
    assert.deepEqual(await pair(probe), current);
    await inspect(`${label}:repaired`);
  }

  async function edit(label, patch = {}, { replay, slug, nonCard } = {}) {
    const before = compact && (replay || nonCard) ? await pair(probe) : null;
    const data = defined({ ...input(probe), ...patch });
    const args = defined({ id: probe._id, data, slug });
    assert.equal(
      await timed(label, save, args),
      probe._id,
      "External product ID changed",
    );
    for (const key of Object.keys(patch)) delete probe[key];
    Object.assign(probe, data);
    if (slug) probe.slug = slug;
    slugs.add(probe.slug);
    names.add(probe.name);
    const after = compact ? await projection() : null;
    await inspect(label);
    if (compact && nonCard) {
      nonCardEdits[label] = isDeepStrictEqual(before, after);
      assert(nonCardEdits[label], `Unnecessary derived rewrite: ${label}`);
    }
    if (compact && replay)
      await challenge(label, before.summary, after, replay === "bound");
  }

  async function reject(path, args, code) {
    await assert.rejects(
      () => admin(path, args),
      (err) => err?.data?.code === code || String(err?.message).includes(code),
      `${path} must reject with ${code}`,
    );
    rejected.push(code);
  }

  try {
    a = await category("left", 91);
    b = await category("right", 92);
    older = await create("older", "Vantrel", 610_007, a._id);
    probe = await create("subject", "Firalune", 710_311, a._id, true);
    newer = await create("newer", "Xeropus", 620_013, a._id);
    remote = await create("remote", "Ortayne", 630_019, b._id);
    const ids = products.map((p) => p._id);
    const sources = await docs(ids);
    assert.deepEqual(
      sources.map((p) => p._id),
      ids,
    );
    assert(
      sources.every(
        (p, i) => !i || sources[i - 1]._creationTime < p._creationTime,
      ),
    );
    names.add(probe.name);
    slugs.add(probe.slug);
    const initial = compact ? await projection() : null;
    await inspect("create");

    const id = probe._id;
    const privateCalls = [
      [save, { id, data: input(probe) }],
      [remove, { id }],
      ["perfSync:fault", { legacy: id }],
      [
        "catalog:saveCategory",
        {
          id: a._id,
          data: { name: a.name, sortOrder: a.sortOrder, isActive: true },
        },
      ],
      ["catalog:deleteCategory", { id: a._id }],
    ];
    if (compact)
      privateCalls.push(
        ...[
          ["replay", { id, snapshot: initial.summary }],
          ["abortSave", { id }],
          ["gate", { id: a._id, mode: "open" }],
          ["reconstruct", { id }],
          ["keepDeletedSnapshot", { id, parkingId: remote._id }],
          ["removeOrphan", { id, summaryId: permanentId }],
        ].map(([name, args]) => [`compactAdversary:${name}`, args]),
      );
    for (const [path, args] of privateCalls) {
      await assert.rejects(
        () => anonymousMutation(path, args),
        /public function/i,
        path,
      );
      denied.push(path);
    }

    await edit("unchanged", {}, { nonCard: true });
    await edit(
      "private-image-width",
      {
        images: probe.images.map((i) => ({ ...i, width: i.width + 4 })),
      },
      { nonCard: true },
    );
    await edit(
      "detail-only",
      {
        description: "Revised fictional description",
        colors: ["sand", "blue"],
      },
      { nonCard: true },
    );
    await edit(
      "price-and-old-price",
      { price: 731_111, oldPrice: 809_131 },
      { replay: "bound" },
    );
    await edit("positive-inventory", { stock: 7 });
    await edit("zero-stock", { stock: 0 });
    await edit("restock", { stock: 2 });
    await edit("offer-off", { isOffer: false });
    await edit("offer-on", { isOffer: true });
    await edit(
      "primary-thumbnail-alt",
      {
        images: probe.images.map((i) => ({ ...i, isPrimary: !i.isPrimary })),
      },
      { replay: "bound" },
    );
    await edit("rename-retain-slug", { name: "Qorilune" }, { replay: "bound" });
    await edit(
      "replace-slug-and-card",
      {
        name: "Tavenori",
        price: 757_139,
        oldPrice: undefined,
        images: gallery("revised"),
      },
      { slug: "write-probe-revised", replay: "bound" },
    );
    await edit("move-active", { categoryId: b._id }, { replay: "bound" });
    await edit(
      "move-inactive",
      { categoryId: inactive._id },
      { replay: "old" },
    );
    await edit("move-back", { categoryId: a._id });
    const beforeDisable = compact ? await pair(probe) : null;
    await edit("disable", { isActive: false }, { replay: "old" });
    await edit("reenable", { isActive: true });
    if (compact)
      await challenge(
        "disable-reenable",
        beforeDisable.summary,
        await projection(),
      );

    const snapshot = async () => ({
      source: (await docs([id]))[0],
      derived: compact ? await pair(probe) : null,
    });
    const committed = await snapshot();
    for (const [code, patch] of [
      ["OLD_PRICE", { oldPrice: probe.price }],
      ["INCOMPLETE_PRODUCT", { images: [] }],
    ]) {
      await reject(
        save,
        { id, data: { ...input(probe), name: "Rejectedprobe", ...patch } },
        code,
      );
      assert.deepEqual(
        await snapshot(),
        committed,
        `${code}: committed records changed`,
      );
    }
    if (compact) {
      await reject(
        "compactAdversary:abortSave",
        { id },
        "WRITE_PROBE_ABORT_AFTER_SYNC",
      );
      assert.deepEqual(
        await snapshot(),
        committed,
        "Nested write escaped rollback",
      );
    }
    await inspect("rollback");

    await admin(legacyWrite, { legacy: id });
    const [invalid] = await docs([id]);
    assert.deepEqual(
      [invalid.isActive, invalid.isPublished, invalid.price],
      [true, true, -1],
    );
    const validPrice = probe.price;
    probe.price = -1;
    await inspect("invalid-source-with-true-flag");
    if (compact)
      await challenge(
        "invalid-source",
        committed.derived.summary,
        await projection(),
      );
    await edit("repair-invalid-source", { price: validPrice });

    if (compact) {
      const granted = await projection();
      try {
        for (const mode of ["pending", "inactive"]) {
          await adversary("gate", { id: a._id, mode });
          blocked = a._id;
          assert.deepEqual(
            await pair(probe),
            granted,
            "Category gate altered the live grant",
          );
          assert.equal(
            await query("categories:getBySlug", { slug: a.slug }),
            null,
          );
          assert(
            !(await query("categories:listPublic", {})).some(
              (c) => c.id === a._id,
            ),
          );
          await inspect(`live-grant:${mode}`);
        }
      } finally {
        await adversary("gate", { id: a._id, mode: "open" });
        blocked = undefined;
      }
      await inspect("live-category-repaired");

      for (const p of [newer, older])
        await adversary("reconstruct", { id: p._id });
      const [oldPair, newPair] = await pairs([older._id, newer._id]);
      assert(
        oldPair.summary._creationTime > newPair.summary._creationTime,
        "Physical summary order not reversed",
      );
      assert.deepEqual(await docs([older._id, newer._id]), [
        sources[0],
        sources[2],
      ]);
      await inspect("reversed-summary-creation-order");
    }

    await timed("delete", remove, { id });
    probe.deleted = true;
    assert.deepEqual(await docs([id]), [null]);
    if (compact) await projection();
    await inspect("delete");

    if (compact) {
      const prior = await pair(older);
      await inspect("before-orphan", older);
      const summaryId = await adversary("keepDeletedSnapshot", {
        id: older._id,
        parkingId: id,
      });
      older.deleted = true;
      try {
        assert.equal(summaryId, prior.summary._id);
        assert.deepEqual(await docs([older._id]), [null]);
        assert.deepEqual(await pair(older), {
          summary: prior.summary,
          grant: null,
        });
        await inspect("deleted-same-id-orphan", older);
        replays.push("deleted:same-id-orphan");
      } finally {
        await adversary("removeOrphan", { id: older._id, summaryId });
      }
      assert.deepEqual(await pair(older), { summary: null, grant: null });
      await inspect("orphan-removed", older);
    }
  } finally {
    // Only remove IDs returned by our successful creates; no stress-row edits.
    const ids = products.map((p) => p._id);
    const remaining = ids.length ? await docs(ids) : [];
    for (const p of remaining.filter(Boolean))
      await admin(remove, { id: p._id });
    if (ids.length) {
      assert.deepEqual(
        await docs(ids),
        ids.map(() => null),
      );
      if (compact)
        assert.deepEqual(
          await pairs(ids),
          ids.map(() => ({ summary: null, grant: null })),
        );
    }
    for (const c of ownedCategories.toReversed()) {
      await admin("catalog:deleteCategory", { id: c._id });
      assert.equal(await query("categories:getBySlug", { slug: c.slug }), null);
    }
  }

  return {
    measured,
    publicCheckpoints: checkpoints,
    anonymousRejected: denied,
    rollbackCodes: rejected,
    hiddenSources: [
      "valid-in-inactive-category",
      "disabled",
      "invalid-with-published-flag",
      "deleted",
    ],
    compact: compact
      ? {
          sameRowReplays: replays,
          unchangedProjection: nonCardEdits,
          boundGrantDeniedIn: ["pending-category", "inactive-category"],
          reversedSummaryOrder: true,
        }
      : null,
    removed: { products: products.length, categories: ownedCategories.length },
  };
}
