import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { searchCases } from "./dataset.mjs";
import { application, checkpoint, fingerprint, workload } from "./project.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const [flag, saved, ...extra] = process.argv.slice(2);
assert.ok(!flag || (flag === "--resume" && saved && !extra.length));
const pair = saved ?? randomUUID();
assert.match(pair, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
const prefix = join(root, ".convex", `catalog-045b-${pair}`);
const workloadHash = workload(root);
const appHashes = Object.fromEntries(
  ["baseline", "integrated"].map((arm) => [
    arm,
    fingerprint(application(root, arm)),
  ]),
);
console.log("Isolated comparison pair:", pair);
function run(variant, detailSlug) {
  const file = `${prefix}-${variant}.json`;
  if (!existsSync(file)) {
    execFileSync(
      process.execPath,
      [
        join(root, "tests/performance/run.mjs"),
        variant,
        pair,
        workloadHash,
        appHashes[variant],
        ...(detailSlug ? [detailSlug] : []),
      ],
      { cwd: root, stdio: "inherit" },
    );
  } else assert.equal(flag, "--resume");
  const r = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(
    r.workloadHash,
    workloadHash,
    "Paired workload changed; start a new comparison",
  );
  assert.equal(r.variant, variant);
  assert.equal(r.pair, pair);
  assert.equal(r.application.sha256, appHashes[variant]);
  assert.equal(
    r.application.source,
    variant === "baseline" ? checkpoint : "working application",
  );
  assert.equal(r.application.unchangedNonGeneratedInputs, true);
  assert.equal(r.temporaryStateRemoved, true);
  assert.equal(r.executions.failure, null);
  assert.ok(
    r.executions.naturalWorkers.matchesLedger,
    "Partial worker logs: do not extrapolate as a measured run",
  );
  assert.equal(
    r.executions.naturalWorkers.count,
    r.synchronization.naturalActivation.scheduledBatches,
  );
  assert.ok(
    r.traffic.endpoints.every(
      (e) => e.databaseIoSource === "uncached local execution",
    ),
  );
  assert.ok(
    r.traffic.adminMonthly.operations.every(
      (o) =>
        o.databaseIoSource.startsWith("scaled local group:") ||
        o.databaseIoSource === "twice ledger-matched natural activation",
    ),
  );
  assert.equal(r.executions.correlated.length, 14);
  for (const c of r.executions.correlated) {
    assert.equal(c.samples.length, 6);
    assert.equal(
      c.samples[0]?.cached,
      false,
      `Unverified first miss for ${c.path}`,
    );
    for (const s of c.samples)
      assert.ok(
        s &&
          [s.ioReadBytes, s.ioWriteBytes, s.readBytes, s.documents].every(
            Number.isFinite,
          ),
      );
    assert.ok(c.samples[0].ioReadBytes > 0);
    assert.ok(
      c.samples.slice(1).every((s) => s.cached === true && s.ioReadBytes === 0),
    );
  }
  assert.equal(r.measuredWrites.length, 20);
  for (const { label, metrics } of r.measuredWrites) {
    assert.ok(
      metrics &&
        [
          metrics.ioReadBytes,
          metrics.ioWriteBytes,
          metrics.indexRowsWritten,
          metrics.written,
        ].every(Number.isFinite),
      `Missing mutation counters: ${label}`,
    );
  }
  return r;
}
const before = run("baseline");
const after = run("integrated", before.detailSlug);
for (const key of [
  "convex",
  "backend",
  "platform",
  "node",
  "detailSlug",
  "fixtureInputs",
])
  assert.deepEqual(after[key], before[key], key);
assert.deepEqual(after.dataset.categories, before.dataset.categories);
assert.deepEqual(after.queries.invalidArgs, before.queries.invalidArgs);
assert.equal(after.queries.invalidArgs.length, 25);
assert.equal(after.dataset.products, 5_000);
assert.equal(after.dataset.eligible, 4_250);
assert.equal(after.dataset.imageReferences, 15_000);
assert.equal(after.migration.meters.totals.calls, after.migration.steps + 2);
assert.equal(
  after.derivedSizes.summaries.convexValueBytes.n,
  before.dataset.products,
);
assert.equal(
  after.derivedSizes.grants.convexValueBytes.n,
  before.dataset.eligible,
);
const ordered = (r) =>
  r.queries.traversals
    .filter((t) => t.path !== "products:searchByName")
    .map(({ path, scope, size, pages, orderHash, pageLengths }) => ({
      path,
      scope,
      size,
      pages,
      orderHash,
      pageLengths,
    }));
assert.deepEqual(
  ordered(after),
  ordered(before),
  "Creation order, membership or forward page boundaries changed",
);
assert.equal(ordered(after).length, 16);
for (const k of ["items", "isDone", "pageStatus"])
  assert.equal(
    after.queries.wideRange.page[k],
    before.queries.wideRange.page[k],
  );
assert.equal(before.queries.search.length, 48);
assert.equal(after.queries.search.length, 48);
assert.deepEqual(
  before.queries.search.map((r) => [r.label, r.size]),
  searchCases.flatMap((c) => [
    [c.label, 20],
    [c.label, 40],
  ]),
);
const searchParity = before.queries.search.map((a, i) => {
  const b = after.queries.search[i];
  assert.equal(a.label, b.label);
  assert.equal(a.size, b.size);
  for (const key of ["membershipHash", "orderHash"]) {
    assert.match(a[key], /^[0-9a-f]{64}$/);
    assert.equal(a[key], b[key], `Different ${key}: ${a.label}/${a.size}`);
  }
  return {
    label: a.label,
    size: a.size,
    before: a.matched,
    after: b.matched,
    sameMembers: true,
    sameOrder: true,
  };
});
const queries = before.executions.correlated.map((a, i) => {
  const b = after.executions.correlated[i];
  const metric = (r, c) => {
    const x = r.queries.samples[i];
    assert.equal(x.path, c.path);
    return {
      ...c.samples[0],
      returned: x.returned,
      firstMs: x.firstMs,
      repeatMedianMs: x.repeatMedianMs,
      repeatP95Ms: x.repeatP95Ms,
    };
  };
  assert.equal(a.path, b.path);
  assert.equal(a.size, b.size);
  const original = metric(before, a),
    compact = metric(after, b);
  assert.equal(original.returned, compact.returned);
  return {
    path: a.path,
    size: a.size,
    original,
    compact,
    reductionPct: 100 * (1 - compact.ioReadBytes / original.ioReadBytes),
  };
});
assert.deepEqual(
  before.measuredWrites.map((w) => w.label),
  after.measuredWrites.map((w) => w.label),
);
const writes = before.measuredWrites.map((a, i) => {
  const b = after.measuredWrites[i];
  if (a.label === "delete") {
    assert.equal(a.path, "baselineFixture:deleteProduct");
    assert.equal(b.path, "catalog:deleteProduct");
  } else assert.equal(a.path, b.path);
  return {
    label: a.label,
    beforePath: a.path,
    afterPath: b.path,
    original: a.metrics,
    compact: b.metrics,
  };
});
const monthly = before.traffic.monthly.map((a, i) => {
  const b = after.traffic.monthly[i];
  assert.equal(a.visits, b.visits);
  const units = (n) => {
    assert.ok(Number.isFinite(n) && n > 0, "Missing monthly budget component");
    return { bytes: n, GB: n / 1e9, GiB: n / 2 ** 30 };
  };
  const model = (x) => ({
    noCache: units(x.databaseIoBytes0PctCacheIncludingAdmin),
    halfPublicCache: units(x.databaseIoBytes50PctCacheIncludingAdmin),
  });
  return { visits: a.visits, original: model(a), compact: model(b) };
});
const comparison = {
  pair,
  workloadHash,
  application: { baseline: before.application, integrated: after.application },
  migration: after.migration,
  recovery: after.recovery,
  queries,
  writes,
  monthly,
  searchParity,
  ordinaryTraversals: ordered(after).length,
  estimatedAdditionalStorageBytes:
    5 * after.derivedSizes.summaries.convexValueBytes.total +
    2 * after.derivedSizes.grants.convexValueBytes.total,
  storageAssumption:
    "Summary and grant rows plus four explicit ordinary summary indexes and one grant index; excludes the control singleton, built-ins, original indexes, second search index and historical/system data. Not a physical measurement.",
};
const output = `${prefix}-comparison.json`;
if (existsSync(output))
  assert.deepEqual(JSON.parse(readFileSync(output, "utf8")), comparison);
else writeFileSync(output, JSON.stringify(comparison, null, 2), { flag: "wx" });
console.log(
  "Paired execution, DTO, ordering and workload checks passed:",
  output,
);
