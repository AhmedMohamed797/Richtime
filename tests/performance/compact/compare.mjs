import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const [flag, saved, ...extra] = process.argv.slice(2);
assert.ok(!flag || (flag === "--resume" && saved && !extra.length));
const pair = saved ?? randomUUID();
assert.match(pair, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
const prefix = join(root, ".convex", `summary-${pair}`);
const hash = createHash("sha256");
for (const dir of ["convex", "shared", "tests/performance"]) {
  for (const file of readdirSync(join(root, dir))
    .filter((f) => /\.(?:ts|mjs)$/.test(f))
    .sort()) {
    hash.update(file).update(readFileSync(join(root, dir, file)));
  }
}
for (const path of [
  "package-lock.json",
  "tests/performance/compact/check-writes.mjs",
  "tests/performance/compact/baseline-delete.mjs",
]) {
  hash.update(readFileSync(join(root, path)));
}
const workloadHash = hash.digest("hex");
console.log("Isolated comparison pair:", pair);
function run(variant, detailSlug) {
  let fingerprint = workloadHash;
  if (variant === "compact") {
    const model = join(root, "tests/performance/compact/model");
    const digest = createHash("sha256").update(workloadHash);
    const sources = readdirSync(model)
      .sort()
      .map((f) => join(model, f));
    for (const name of ["install.mjs", "adversary.mjs"])
      sources.push(join(root, "tests/performance/compact", name));
    for (const source of sources) digest.update(readFileSync(source));
    fingerprint = digest.digest("hex");
  }
  const file = `${prefix}-${variant}.json`;
  if (!existsSync(file)) {
    execFileSync(
      process.execPath,
      [
        join(root, "tests/performance/run.mjs"),
        variant,
        pair,
        fingerprint,
        ...(detailSlug ? [detailSlug] : []),
      ],
      { cwd: root, stdio: "inherit" },
    );
  } else assert.equal(flag, "--resume");
  const r = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(
    r.workloadHash,
    fingerprint,
    "Paired workload changed; start a new comparison",
  );
  assert.equal(r.variant, variant);
  assert.equal(r.pair, pair);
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
  }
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
const after = run("compact", before.detailSlug);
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
for (const k of ["items", "isDone", "pageStatus"])
  assert.equal(
    after.queries.wideRange.page[k],
    before.queries.wideRange.page[k],
  );
const searchParity = before.queries.search.map((a, i) => {
  const b = after.queries.search[i];
  assert.equal(a.label, b.label);
  assert.equal(a.size, b.size);
  const sameMembers = a.membershipHash === b.membershipHash;
  if (a.kind !== "limit")
    assert.ok(sameMembers, `Different search membership: ${a.label}`);
  return {
    label: a.label,
    size: a.size,
    before: a.matched,
    after: b.matched,
    sameMembers,
    sameOrder: a.orderHash === b.orderHash,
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
  before.measuredWrites.map((w) => [w.label, w.path]),
  after.measuredWrites.map((w) => [w.label, w.path]),
);
const writes = before.measuredWrites.map((a, i) => ({
  label: a.label,
  path: a.path,
  original: a.metrics,
  compact: after.measuredWrites[i].metrics,
}));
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
  compactHash: after.workloadHash,
  queries,
  writes,
  monthly,
  searchParity,
  ordinaryTraversals: ordered(after).length,
  estimatedAdditionalStorageBytes:
    5 * after.derivedSizes.summaries.convexValueBytes.total +
    2 * after.derivedSizes.grants.convexValueBytes.total,
  storageAssumption:
    "Rows plus four explicit ordinary indexes on summaries and one on grants; excludes built-ins, original indexes, second search index, historical/system data. Not a physical measurement.",
};
const output = `${prefix}-comparison.json`;
if (existsSync(output))
  assert.deepEqual(JSON.parse(readFileSync(output, "utf8")), comparison);
else writeFileSync(output, JSON.stringify(comparison, null, 2), { flag: "wx" });
console.log(
  "Paired execution, DTO, ordering and workload checks passed:",
  output,
);
