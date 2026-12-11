import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const maintenance = "catalogMaintenance:";
const options = { cursor: null, numItems: 3 };

async function closed(query, product) {
  for (const [path, args, expected] of [
    ["categories:listPublic", {}, []],
    ["categories:getBySlug", { slug: "perfumes" }, null],
    ["settings:getPublic", {}, null],
    ["products:getBySlug", { slug: product.slug }, null],
    ["products:getByIds", { ids: [product._id] }, []],
    ["products:listRelated", { id: product._id }, []],
    ["health:ping", {}, "ok"],
  ])
    assert.deepEqual(await query(path, args), expected, `Not closed: ${path}`);
  for (const [name, args] of [
    ["listLatest", {}],
    ["listOffers", {}],
    ["listByCategory", { slug: "perfumes" }],
    ["searchByName", { text: "0000" }],
  ]) {
    const page = await query(`products:${name}`, {
      ...args,
      paginationOpts: options,
    });
    assert.deepEqual(page.page, [], `Not closed: ${name}`);
    assert.equal(page.isDone, true);
  }
}

export async function migrate({ admin, query, measure, rows, dataset }) {
  const status = () => admin(maintenance + "status", {});
  const witness = rows[0];
  assert.ok(witness.isPublished && witness.isOffer);
  const missing = await status();
  assert.deepEqual([missing.mode, missing.stage], ["closed", "missing"]);
  assert.equal(await admin("compactFixture:emptyDerived", {}), true);
  await closed(query, witness);
  const start = performance.now();
  const op = { operation: "rebuild" };
  let state = await measure("begin", maintenance + "begin", op);
  const pages = {};
  let steps = 0,
    resumed = false;
  while (state.stage !== "ready") {
    assert.equal(state.mode, "closed");
    assert.notEqual(
      state.stage,
      "failed",
      `Rebuild audit failed: ${JSON.stringify(state.firstIssue)}`,
    );
    assert.ok(++steps <= 5_000, "Migration exceeded fixture step budget");
    const stage = state.stage;
    const next = await measure(stage, maintenance + "step", {});
    pages[stage] = (pages[stage] ?? 0) + 1;
    if (!resumed && stage === "backfill" && next.stage === "backfill") {
      assert.ok(
        next.cursor &&
          next.counts.rebuilt > 0 &&
          next.counts.rebuilt < rows.length,
      );
      await closed(query, witness);
      assert.deepEqual(
        await status(),
        next,
        "Partial backfill checkpoint did not persist",
      );
      assert.deepEqual(
        await admin(maintenance + "begin", op),
        next,
        "Repeated begin lost the checkpoint",
      );
      resumed = true;
    }
    state = next;
  }
  assert.ok(resumed);
  assert.equal(state.mode, "closed");
  for (const [key, count] of Object.entries({
    rebuilt: rows.length,
    products: rows.length,
    summaries: rows.length,
    grants: dataset.eligible,
    issues: 0,
  }))
    assert.equal(state.counts[key], count, `Unexpected audited ${key}`);
  await closed(query, witness);
  const active = await measure("activate", maintenance + "activate", {});
  assert.deepEqual([active.mode, active.stage], ["compact", "compact"]);
  assert.deepEqual(await status(), active);
  return {
    rawLegacyRows: rows.length,
    noDerivedBeforeBegin: true,
    resumedCheckpoint: true,
    pages,
    steps,
    readyCounts: state.counts,
    localWallMsIncludingProbes: Math.round(performance.now() - start),
  };
}

export function migrationMeters(measured) {
  const totals = {},
    stages = {};
  const keys = [
    "documents",
    "ioReadBytes",
    "ioWriteBytes",
    "written",
    "indexRowsWritten",
  ];
  for (const { label, metrics } of measured) {
    assert.ok(metrics, `Missing native migration completion: ${label}`);
    for (const group of [totals, (stages[label] ??= {})]) {
      group.calls = (group.calls ?? 0) + 1;
      for (const key of keys) {
        assert.ok(
          Number.isFinite(metrics[key]),
          `Missing migration meter ${key}`,
        );
        group[key] = (group[key] ?? 0) + metrics[key];
      }
    }
  }
  return {
    totals,
    stages,
    excludes:
      "Seed, checkpoint/closed-read probes and the idempotent resume check. Not steady-state monthly traffic.",
  };
}

// The raw privileged operation deliberately leaves the old GRANTED summary
// intact. Never do this while serving; prove audit failure and explicit source
// rollback instead of suggesting compact readers can detect a full-source bypass.
export async function recover({ admin, query, rows }) {
  const call = (name, args = {}) => admin(maintenance + name, args);
  const subject = rows[0];
  const records = () => admin("compactFixture:records", { ids: [subject._id] });
  const previous = await records();
  assert.ok(previous[0].grant && previous[0].summary.price >= 0);
  const firstPage = await query("products:listLatest", {
    paginationOpts: options,
  });
  assert.ok(firstPage.page.length && !firstPage.isDone);
  const locked = await call("close");
  assert.deepEqual([locked.mode, locked.stage], ["closed", "closed"]);
  await admin("perfSync:fault", { legacy: subject._id });
  const [raw] = await admin("perfFixture:documents", { ids: [subject._id] });
  assert.deepEqual([raw.isPublished, raw.price], [true, -1]);
  assert.deepEqual(
    await records(),
    previous,
    "The deliberate raw fault was silently synchronized",
  );
  await closed(query, subject);
  let state = await call("begin", { operation: "verify" }),
    steps = 0;
  while (state.stage !== "failed") {
    assert.equal(state.mode, "closed");
    assert.notEqual(
      state.stage,
      "ready",
      "An unverified granted stale card could be activated",
    );
    assert.ok(++steps <= 5_000);
    state = await call("step");
  }
  assert.ok(state.counts.issues > 0);
  assert.deepEqual(state.firstIssue, {
    code: "PROJECTION_OR_GRANT",
    productId: subject._id,
  });
  await closed(query, subject);
  await assert.rejects(
    () => call("activate"),
    (err) =>
      err?.data?.code === "CATALOG_NOT_VERIFIED" ||
      String(err?.message).includes("CATALOG_NOT_VERIFIED"),
  );
  const source = await call("rollback");
  assert.deepEqual([source.mode, source.stage], ["source", "source"]);
  assert.deepEqual(
    await records(),
    previous,
    "Rollback must not repair the fixture or use its stale grant",
  );
  assert.deepEqual(
    await query("products:getByIds", { ids: [subject._id] }),
    [],
  );
  assert.equal(await query("products:getBySlug", { slug: subject.slug }), null);
  const control = rows.find(
    (p) =>
      p.isPublished && p !== subject && p.categoryId !== subject.categoryId,
  );
  assert.deepEqual(
    (await query("products:getByIds", { ids: [control._id] })).map((p) => p.id),
    [control._id],
  );
  for (const key of ["cursor", "endCursor"]) {
    await assert.rejects(
      () =>
        query("products:listLatest", {
          paginationOpts: { ...options, [key]: firstPage.continueCursor },
        }),
      /cursor|pagination/i,
    );
  }
  return {
    rawFaultBehindClosedReads: true,
    grantedRowUnchanged: true,
    verifySteps: steps,
    auditIssues: state.counts.issues,
    firstIssue: state.firstIssue,
    compactActivationDenied: true,
    rollback: source.mode,
    staleContinueAndEndCursorsRejected: true,
  };
}
