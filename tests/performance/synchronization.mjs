import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { setTimeout as delay } from "node:timers/promises";

const ms = (n) => Number(n.toFixed(3));
const elapsed = (start) => ms(performance.now() - start);
const ids = (page) => page.map((p) => p.id);
const workerRows = 16;
const workerBytes = 512 * 1024;
const pollMs = 50;
const timeoutMs = 180_000;

function continuation(page, seen) {
  const next = page.continueCursor;
  assert.equal(typeof next, "string", "missing nonterminal cursor");
  assert(next && !seen.has(next), "empty or repeated nonterminal cursor");
  seen.add(next);
  return next;
}

export async function stressSync({
  query,
  admin,
  rows,
  categories,
  markNatural,
  legacyWrite,
  paired = false,
}) {
  const target = categories.find((c) => c.slug === "perfumes");
  assert(target?.isActive && target.syncCursor === undefined);
  const id = target._id;
  const byId = new Map(rows.map((p) => [p._id, p]));
  const ordered = [...rows].sort((a, b) => b._creationTime - a._creationTime);
  const members = new Set(
    rows.filter((p) => p.categoryId === id).map((p) => p._id),
  );
  assert.equal(members.size, 2000, "stress the actual largest category");
  const visible = ordered.filter((p) => p.isPublished);
  const witness = visible.find((p) => members.has(p._id) && p.isOffer);
  assert(witness, "missing published offer in the largest category");
  const outgoing = visible.find((p) => members.has(p._id) && p !== witness);
  const legacy = visible.find(
    (p) =>
      members.has(p._id) &&
      p !== outgoing &&
      p._creationTime < witness._creationTime,
  );
  const incoming = visible.find((p) => !members.has(p._id));
  const control = visible.find(
    (p) =>
      !members.has(p._id) &&
      p !== incoming &&
      p._creationTime < witness._creationTime,
  );
  assert(legacy && outgoing && incoming && control, "missing sync probes");
  const markerName = witness.normalizedName.split(" ").at(-1);
  assert.match(markerName, /^\d{4}$/, "expected unique fixture search token");
  const read = (name, args = {}) => admin(`perfSync:${name}`, args, "query");
  const write = (name, args) => admin(`perfSync:${name}`, args, "mutation");
  const state = (extra = {}) => read("state", { id, ...extra });
  const list = (name, cursor, numItems, args = {}) =>
    query(`products:${name}`, {
      ...args,
      paginationOpts: { cursor, numItems },
    });
  const detail = (p) => query("products:getBySlug", { slug: p.slug });
  const move = (p, categoryId) =>
    write("moveProduct", { id: p._id, categoryId });
  const fault = (stale = false) =>
    admin(legacyWrite, {
      legacy: legacy._id,
      ...(stale && { stale: witness._id }),
    });
  const head = () => read("headJob");

  // Find the real one-row pages on which this offer appeared, not hypothetical
  // cursors derived from fixture indices or from a returned DTO's ID.
  async function beforeWitness(name, prefix = new Set()) {
    let cursor = null;
    const seen = new Set();
    for (let n = 0; n <= rows.length; n++) {
      const result = await list(name, cursor, 1);
      assert(!result.isDone, `expected a nonterminal ${name} witness`);
      assert.equal(result.page.length, 1);
      if (result.page[0]?.id === witness._id) return cursor;
      assert(!prefix.has(result.page[0].id));
      prefix.add(result.page[0].id);
      cursor = continuation(result, seen);
    }
    assert.fail(`missing baseline witness in ${name}`);
  }
  const prefix = new Set();
  const latestStart = await beforeWitness("listLatest", prefix);
  const offersStart = await beforeWitness("listOffers");
  const baselineSettings = await query("settings:getPublic", {});
  const publicBoundaries = {};
  async function checkPublic(label, open) {
    const start = performance.now();
    const category = await query("categories:getBySlug", { slug: target.slug });
    assert.equal(category?.id ?? null, open ? id : null);
    const navigation = await query("categories:listPublic", {});
    assert.equal(
      navigation.some((c) => c.id === id),
      open,
    );
    assert.equal(
      (await detail(witness))?.id ?? null,
      open ? witness._id : null,
    );
    const related = await query("products:listRelated", { id: witness._id });
    if (open)
      assert(
        related.length &&
          related.every((p) => members.has(p.id) && p.id !== witness._id),
      );
    else assert.deepEqual(related, []);
    const favorites = await query("products:getByIds", {
      ids: [witness._id, control._id],
    });
    assert.deepEqual(
      ids(favorites),
      open ? [witness._id, control._id] : [control._id],
    );
    const byCategory = await list("listByCategory", null, 20, {
      slug: target.slug,
    });
    if (open)
      assert(
        byCategory.page.length &&
          byCategory.page.every((p) => members.has(p.id)),
      );
    else {
      assert.deepEqual(byCategory.page, []);
      assert(byCategory.isDone, "blocked category listing must be terminal");
    }
    for (const categorySlug of [undefined, target.slug]) {
      const result = await list("searchByName", null, 20, {
        text: markerName,
        ...(categorySlug && { categorySlug }),
      });
      assert.deepEqual(ids(result.page), open ? [witness._id] : []);
      assert(result.isDone, "unique search probe must be exhausted");
    }
    const latest = await list("listLatest", latestStart, 1);
    const offers = await list("listOffers", offersStart, 1);
    for (const result of [latest, offers]) {
      assert.deepEqual(ids(result.page), open ? [witness._id] : []);
      assert.equal(result.isDone, false);
    }
    assert.deepEqual(await query("settings:getPublic", {}), baselineSettings);
    assert.equal(await query("health:ping", {}), "ok");
    publicBoundaries[label] = { visible: open, elapsedMs: elapsed(start) };
    return latest;
  }

  // Verify every member and materialized flag using independent bounded pages.
  // These document-size observations are NOT scheduler or billing counters.
  async function audit(active) {
    const seen = new Set(),
      cursors = new Set(),
      histogram = {};
    let cursor = null,
      pages = 0,
      published = 0,
      maxDocumentBytesPerPage = 0;
    do {
      const page = await read("flagsPage", { id, cursor });
      assert(++pages <= members.size + 1 && page.rows.length <= workerRows);
      histogram[page.rows.length] = (histogram[page.rows.length] ?? 0) + 1;
      maxDocumentBytesPerPage = Math.max(
        maxDocumentBytesPerPage,
        page.documentBytes,
      );
      for (const p of page.rows) {
        assert(
          members.has(p.id) && !seen.has(p.id),
          "unexpected or repeated category member",
        );
        seen.add(p.id);
        assert.equal(
          p.published,
          active && byId.get(p.id).isActive && p.id !== legacy._id,
          `raw publication flag for ${byId.get(p.id).slug}`,
        );
        published += Number(p.published);
      }
      if (paired && page.rows.length) {
        const cards = await query("products:getByIds", {
          ids: page.rows.map((p) => p.id),
        });
        assert.deepEqual(
          ids(cards),
          page.rows.filter((p) => p.published).map((p) => p.id),
          "Settled public membership differs from the independent category audit",
        );
      }
      cursor = page.isDone ? null : continuation(page, cursors);
    } while (cursor !== null);
    assert.equal(seen.size, members.size);
    return {
      rows: seen.size,
      published,
      pages,
      rowsPerPageHistogram: histogram,
      maxDocumentBytesPerPage,
      ...(paired && { publicIdsChecked: seen.size }),
    };
  }

  // Walk backward to an exact pre-run job ID. Count executions, never estimate
  // them as ceil(productCount / pageSize). Ignore jobs for unrelated targets.
  async function ledger(previous) {
    const matching = new Map(),
      cursors = new Set();
    let cursor = null;
    for (let n = 0; n <= members.size + 1; n++) {
      const page = await read("jobsPage", { cursor });
      for (const job of page.rows) {
        if (job.id === previous) return matching;
        if (job.name !== "catalog.js:syncCategory" || job.categoryId !== id)
          continue;
        assert(!matching.has(job.id), "duplicate scheduler history entry");
        assert.notEqual(job.state, "failed", job.error ?? "worker failed");
        matching.set(job.id, job);
      }
      if (page.isDone) {
        assert.equal(
          previous,
          null,
          "scheduler history did not reach its anchor",
        );
        return matching;
      }
      cursor = continuation(page, cursors);
    }
    assert.fail("scheduler history page bound exceeded");
  }

  async function finish(
    previous,
    active,
    expectedCanceled = [],
    requiredSuccess = [],
  ) {
    const start = performance.now();
    let hiddenSnapshots = 0,
      hiddenWithTrueFlag = 0,
      settledAt;
    while (performance.now() - start < timeoutMs) {
      const s = await state({
        ids: [witness._id],
        probeSlug: witness.slug,
        ...(paired && { probeId: witness._id }),
      });
      assert.equal(s.active, active);
      assert.equal(
        s.visible,
        s.active && s.settled,
        "worker exposed a partial category",
      );
      if (paired)
        assert.equal(
          s.listed,
          s.visible,
          "Summary and authoritative detail disagree in one snapshot",
        );
      if (!s.settled) {
        hiddenSnapshots++;
        hiddenWithTrueFlag += Number(s.flags[0].published);
      } else {
        settledAt ??= elapsed(start);
        const jobs = await ledger(previous);
        if (
          [...jobs.values()].every((j) =>
            ["success", "canceled"].includes(j.state),
          )
        ) {
          const successful = [...jobs.values()].filter(
            (j) => j.state === "success",
          );
          const canceled = [...jobs.values()].filter(
            (j) => j.state === "canceled",
          );
          assert.deepEqual(
            new Set(canceled.map((j) => j.id)),
            new Set(expectedCanceled),
          );
          for (const job of requiredSuccess)
            assert.equal(jobs.get(job)?.state, "success");
          assert(successful.length > 0, "no completed scheduled workers");
          for (const j of successful)
            assert(
              Number.isFinite(j.scheduled) &&
                Number.isFinite(j.completed) &&
                j.completed >= j.scheduled,
              "missing worker times",
            );
          const firstScheduledAtMs = Math.min(
            ...successful.map((j) => j.scheduled),
          );
          const lastCompletedAtMs = Math.max(
            ...successful.map((j) => j.completed),
          );
          return {
            successfulDeliveries: successful.length,
            canceledContinuations: canceled.length,
            firstScheduledAtMs,
            lastCompletedAtMs,
            schedulerSpanMs: ms(lastCompletedAtMs - firstScheduledAtMs),
            settlementObservedAfterMs: settledAt,
            hiddenSnapshots,
            hiddenWithTrueFlag,
          };
        }
      }
      await delay(pollMs);
    }
    await ledger(previous); // Surface a failed worker rather than just a timeout.
    assert.fail(
      `synchronization did not settle and drain within ${timeoutMs} ms`,
    );
  }

  async function movePair(restore) {
    const other = incoming.categoryId;
    const leaving = restore ? incoming : outgoing;
    const entering = restore ? outgoing : incoming;
    await move(leaving, other);
    await move(entering, id);
    members.delete(leaving._id);
    members.add(entering._id);
    assert.equal(members.size, 2000);
    const s = await state({ ids: [leaving._id, entering._id] });
    assert.deepEqual(
      s.flags.map((p) => [p.categoryId, p.published]),
      [
        [other, true],
        [id, s.active],
      ],
    );
    assert.equal((await detail(leaving))?.category?.id, other);
    assert.equal(await detail(entering), null);
    return {
      targetActive: s.active,
      enteringFlag: s.flags[1].published,
      enteringVisible: false,
      leavingFlag: s.flags[0].published,
      leavingVisible: true,
    };
  }

  const earlyPage = await read("flagsPage", { id, cursor: null });
  const early = earlyPage.rows.find(
    (p) =>
      p.published && ![witness._id, legacy._id, outgoing._id].includes(p.id),
  );
  assert(early, "first worker page lacks an independent published probe");
  // Both moves are ahead of the interrupted ascending scan. The comparison
  // with a later full 2,000-row audit therefore uses the same page boundaries.
  for (const p of [incoming, outgoing])
    assert(p._creationTime > byId.get(earlyPage.rows.at(-1).id)._creationTime);
  await checkPublic("baseline", true);
  assert.equal((await detail(legacy))?.id, legacy._id);
  await fault();
  assert.equal((await state({ ids: [legacy._id] })).flags[0].published, true);
  assert.equal(await detail(legacy), null);
  assert.deepEqual(await query("products:getByIds", { ids: [legacy._id] }), []);
  assert.deepEqual(await query("products:listRelated", { id: legacy._id }), []);

  const offAnchor = await head();
  const offStart = performance.now();
  const holdOff = await write("holdTransition", { id, isActive: false });
  const offAckMs = elapsed(offStart);
  const initial = await state({ ids: [witness._id] });
  assert.deepEqual(
    [
      initial.active,
      initial.settled,
      initial.cursor,
      initial.flags[0].published,
    ],
    [false, false, null, true],
  );
  const empty = await checkPublic("immediatelyInactive", false);
  const issued = continuation(empty, new Set([latestStart]));
  let next = issued,
    continuationPages = 0,
    continuationItems;
  const emptyCursors = new Set([issued]);
  for (;;) {
    const page = await list("listLatest", next, 20);
    assert(++continuationPages <= rows.length + 1);
    assert(
      page.page.every((p) => byId.get(p.id)?.isPublished && !members.has(p.id)),
    );
    if (page.page.length) {
      continuationItems = page.page.length;
      break;
    }
    assert(!page.isDone, "empty nonterminal page must reach a visible item");
    next = continuation(page, emptyCursors);
  }

  const firstStepStart = performance.now();
  const offStep = await write("advance", {
    id,
    expectedCursor: null,
    hold: true,
  });
  const firstStepMs = elapsed(firstStepStart);
  const holdStart = performance.now();
  const partial = await state({ ids: [early.id, witness._id] });
  assert.equal(partial.cursor, offStep.cursor);
  assert.deepEqual(
    partial.flags.map((p) => p.published),
    [false, true],
  );
  const movedWhileInactive = await movePair(false);
  assert.equal(await detail(witness), null);
  assert.equal(
    (await state()).cursor,
    offStep.cursor,
    "interrupted cursor must persist across independent writes and reads",
  );
  const heldMs = elapsed(holdStart);
  const resumed = performance.now();
  const released = await write("advance", {
    id,
    expectedCursor: offStep.cursor,
    hold: false,
  });
  const resumeStepMs = elapsed(resumed);
  const off = await finish(
    offAnchor,
    false,
    [holdOff, offStep.job],
    [released.job],
  );
  const offWallMs = elapsed(offStart);
  const offAudit = await audit(false);
  assert.equal(
    2 + off.successfulDeliveries,
    offAudit.pages,
    "interrupted run did not resume at its checkpoint",
  );

  // Interleave a partial activation with a real old continuation that is still
  // pending at reversal. No timer or overlapping client requests are needed.
  await fault(true);
  const stale = await state({ ids: [witness._id, legacy._id] });
  assert.deepEqual(
    [stale.active, stale.settled, ...stale.flags.map((p) => p.published)],
    [false, true, true, true],
  );
  await checkPublic("settledInactiveWithStaleFlag", false);
  const reversalAnchor = await head();
  const onHoldStart = performance.now();
  const holdOn = await write("holdTransition", { id, isActive: true });
  const activeStart = await state({ ids: [early.id, witness._id] });
  assert.deepEqual(
    [
      activeStart.active,
      activeStart.settled,
      activeStart.cursor,
      ...activeStart.flags.map((p) => p.published),
    ],
    [true, false, null, false, true],
  );
  await checkPublic("reactivatingAtStart", false);
  const onStep = await write("advance", {
    id,
    expectedCursor: null,
    hold: true,
  });
  assert.equal((await state({ ids: [early.id] })).flags[0].published, true);
  const movedWhileReactivating = await movePair(true);
  assert.equal((await state()).cursor, onStep.cursor);
  await checkPublic("reactivatingAtCheckpoint", false);
  const heldActivationMs = elapsed(onHoldStart);
  const reversalStart = performance.now();
  const reversed = await write("reverseWithPendingWorker", {
    id,
    expectedCursor: onStep.cursor,
  });
  assert.notEqual(reversed.stale, reversed.current);
  const rev = await finish(
    reversalAnchor,
    false,
    [holdOn, onStep.job],
    [reversed.stale, reversed.current],
  );
  const reversalWallMs = elapsed(reversalStart);
  const revAudit = await audit(false);
  assert.equal(
    rev.successfulDeliveries,
    revAudit.pages + 1,
    "two live chains must drain, including a redundant delivery after settlement",
  );

  // A separate, unmodified saveCategory with NO held jobs and NO manual calls.
  await fault(true);
  const naturalAnchor = await head();
  await markNatural("start");
  const naturalStart = performance.now();
  const data = {
    name: target.name,
    sortOrder: target.sortOrder,
    isActive: true,
  };
  for (const key of ["icon", "image", "description"])
    if (target[key] !== undefined) data[key] = target[key];
  await admin("catalog:saveCategory", { id, data }, "mutation");
  const naturalAckMs = elapsed(naturalStart);
  const natural = await finish(naturalAnchor, true);
  const naturalWallMs = elapsed(naturalStart);
  await markNatural("end");
  await checkPublic("settledActive", true);
  const naturalAudit = await audit(true);
  assert.equal(natural.successfulDeliveries, naturalAudit.pages);
  assert.equal((await state({ ids: [legacy._id] })).flags[0].published, false);
  assert.equal(await detail(legacy), null);

  // A continuation skips the now-visible witness *behind* its boundary. Run
  // the whole tail to exhaustion; a fresh listing from null must find it again.
  const tailIds = new Set(),
    tailCursors = new Set([issued]);
  const expectedTail = new Set(
    visible
      .filter((p) => p !== witness && p !== legacy && !prefix.has(p._id))
      .map((p) => p._id),
  );
  let tailPages = 0;
  next = issued;
  do {
    const page = await list("listLatest", next, 40);
    assert(++tailPages <= rows.length + 1);
    for (const p of page.page) {
      assert(
        !tailIds.has(p.id) && expectedTail.has(p.id),
        "unexpected item after the issued cursor",
      );
      tailIds.add(p.id);
    }
    next = page.isDone ? null : continuation(page, tailCursors);
  } while (next !== null);
  assert(expectedTail.size > 0);
  assert.equal(
    tailIds.size,
    expectedTail.size,
    "old cursor must reach every eligible item after its boundary",
  );
  const freshCursors = new Set();
  let freshPages = 0;
  for (;;) {
    const page = await list("listLatest", next, 40);
    assert(++freshPages <= rows.length + 1);
    if (page.page.some((p) => p.id === witness._id)) break;
    assert(
      !page.isDone,
      "fresh listing did not recover the newly visible witness",
    );
    next = continuation(page, freshCursors);
  }

  return {
    category: target.slug,
    products: members.size,
    bounds: {
      workerRows,
      workerBytes,
      publicPageRows: 40,
      publicCandidateRows: 64,
      publicCandidateBytes: 1024 * 1024,
      schedulerPollMs: pollMs,
      schedulerTimeoutMs: timeoutMs,
    },
    publicBoundaries,
    deactivation: {
      ...off,
      manualBatches: 2,
      totalBatches: offAudit.pages,
      toggleAckMs: offAckMs,
      firstStepMs,
      heldCheckpointMs: heldMs,
      resumeStepMs,
      wallIncludingHoldsMs: offWallMs,
      audit: offAudit,
    },
    reversal: {
      ...rev,
      manualActivationBatchesBeforeReversal: 2,
      heldActivationMs,
      wallFromReversalMs: reversalWallMs,
      oldAndNewJobsSucceeded: true,
      redundantDeliveries: rev.successfulDeliveries - revAudit.pages,
      audit: revAudit,
    },
    naturalActivation: {
      ...natural,
      scheduledBatches: natural.successfulDeliveries,
      manualBatches: 0,
      preexistingStaleFlags: 2,
      toggleAckMs: naturalAckMs,
      wallMs: naturalWallMs,
      audit: naturalAudit,
    },
    moves: [movedWhileInactive, movedWhileReactivating],
    invalidLegacy: {
      writer: legacyWrite,
      initiallyVisible: true,
      negativePriceHiddenWithTrueFlag: true,
      flagAfterNaturalActivation: false,
    },
    pagination: {
      endpoint: "products:listLatest",
      issuedPageItems: empty.page.length,
      issuedIsDone: empty.isDone,
      continuationPages,
      continuationItems,
      resumedTailPages: tailPages,
      resumedTailItems: tailIds.size,
      witnessInTail: false,
      freshPagesToWitness: freshPages,
    },
  };
}
