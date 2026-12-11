import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { parseEnv } from "node:util";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { getDocumentSize } from "convex/values";
import { Buffer } from "node:buffer";
import { categorySpecs, makeProduct, productCount } from "./dataset.mjs";
import { describeDocuments, distribution } from "./documents.mjs";
import { observeExecutions } from "./executions.mjs";
import { migrate, migrationMeters, recover } from "./migration.mjs";
import { measureQueries } from "./queries.mjs";
import { stressSync } from "./synchronization.mjs";
import { estimateTraffic } from "./traffic.mjs";

const { fetch, Headers, AbortSignal } = globalThis;

const cwd = realpathSync(process.cwd());
const variant = process.env.RICHTIME_PERF_VARIANT;
assert.ok(["baseline", "integrated"].includes(variant));
const compact = variant === "integrated";
const legacyWrite = compact ? "compactFixture:managedLegacy" : "perfSync:fault";
const parent = realpathSync(
  fileURLToPath(new URL("../../.convex/", import.meta.url)),
);
assert.equal(dirname(cwd), parent);
assert.equal(cwd, process.env.RICHTIME_PERF_DIR);
assert.ok(
  basename(cwd).startsWith("perf-test-") && process.env.RICHTIME_PERF_NONCE,
);
const configPath = join(cwd, ".convex", "local", "default", "config.json");
assert.equal(realpathSync(configPath), configPath);
const config = JSON.parse(readFileSync(configPath, "utf8"));
const selection = parseEnv(readFileSync(join(cwd, ".env.local"), "utf8"));
assert.equal(config.ports.cloud, Number(process.env.RICHTIME_PERF_PORT));
assert.equal(config.ports.site, Number(process.env.RICHTIME_PERF_SITE));
assert.equal(config.cloudProjectId, undefined);
assert.equal(
  config.deploymentName,
  `anonymous-perf-${process.env.RICHTIME_PERF_NONCE}`,
);
assert.ok(config.adminKey);
assert.equal(selection.CONVEX_DEPLOYMENT, `anonymous:${config.deploymentName}`);
const origin = `http://127.0.0.1:${config.ports.cloud}`;
assert.equal(selection.VITE_CONVEX_URL, origin);
const instance = await fetch(`${origin}/instance_name`, { redirect: "error" });
assert.ok(instance.ok);
assert.equal(await instance.text(), config.deploymentName);
const nativeVersion = await fetch(`${origin}/version`, { redirect: "error" });
// The CLI looks for tsc in the disposable directory. Use the pinned compiler
// on its generated data model without linking or copying node_modules.
const tsc = fileURLToPath(
  new URL("../../node_modules/typescript/bin/tsc", import.meta.url),
);
execFileSync(
  process.execPath,
  [tsc, "--project", join(cwd, "convex"), "--noEmit"],
  { stdio: "inherit" },
);

const recent = [];
const privateIds = [];
function client(track) {
  return new ConvexHttpClient(origin, {
    logger: false,
    fetch: (url, init) => {
      assert.equal(new URL(url).origin, origin);
      const headers = new Headers(init?.headers);
      if (track) {
        const id = randomBytes(8).toString("hex");
        headers.set("convex-request-id", id);
        track.push(id);
        if (track.length > 6) track.shift();
      }
      return fetch(url, {
        ...init,
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(30000),
      });
    },
  });
}
const privateClient = client(privateIds),
  publicClient = client(recent);
privateClient.setAdminAuth(config.adminKey);
const admin = (path, args) =>
  privateClient.function(makeFunctionReference(path), undefined, args);
const query = (path, args) =>
  publicClient.query(makeFunctionReference(path), args);
const anonymousMutation = (path, args) =>
  publicClient.mutation(makeFunctionReference(path), args);
const measuredAdmin = (writes) => async (label, path, args) => {
  const result = await admin(path, args);
  writes.push({ label, path, id: privateIds.at(-1) });
  return result;
};
assert.equal(
  await admin("perfIdentity:verify", {}),
  process.env.RICHTIME_PERF_NONCE,
  "Wrong disposable deployment",
);
await assert.rejects(
  publicClient.mutation(makeFunctionReference("perfFixture:insertBatch"), {
    batch: [],
  }),
  /public function/i,
);
if (compact)
  await assert.rejects(
    query("compactFixture:records", { ids: [] }),
    /public function/i,
  );
const { categories, settings } = await admin("perfFixture:initialize", {
  specs: categorySpecs,
  ...(compact && { compact: true }),
});
const rows = [];
for (let i = 0; i < productCount; i += 32) {
  const batch = Array.from({ length: Math.min(32, productCount - i) }, (_, j) =>
    makeProduct(i + j, categories),
  );
  const ids = await admin("perfFixture:insertBatch", { batch });
  const docs = await admin("perfFixture:documents", { ids });
  assert.deepEqual(
    docs.map((d) => d._id),
    ids,
  );
  assert.deepEqual(
    docs.map(({ _id, _creationTime, ...data }) => {
      assert.ok(_id && _creationTime > 0);
      return data;
    }),
    JSON.parse(JSON.stringify(batch)),
  );
  rows.push(...docs);
}
const dataset = describeDocuments(rows, categories);
console.log(
  `Verified ${rows.length} raw products, ${dataset.imageReferences} gallery references, ${dataset.eligible} eligible`,
);
let migration, derivedSizes;
if (compact) {
  const mutations = [];
  const finish = observeExecutions(origin, config.adminKey);
  try {
    migration = await migrate({
      admin,
      query,
      rows,
      dataset,
      measure: measuredAdmin(mutations),
    });
  } finally {
    const logged = await finish([], undefined, {}, mutations);
    assert.equal(logged.failure, null);
    if (migration) migration.meters = migrationMeters(logged.measuredWrites);
  }
  const sizes = { summaries: [], grants: [] };
  let lastCreation = -Infinity;
  for (let i = 0; i < rows.length; i += 32) {
    const docs = rows.slice(i, i + 32);
    const ids = docs.map((p) => p._id);
    assert.deepEqual(
      await admin("perfFixture:documents", { ids }),
      docs,
      "Backfill changed canonical products",
    );
    const pairs = await admin("compactFixture:records", { ids });
    assert.equal(pairs.length, docs.length);
    for (const [j, { summary, grant }] of pairs.entries()) {
      assert.equal(summary.productId, ids[j]);
      assert.equal(summary.categoryId, docs[j].categoryId);
      assert.equal(summary.productCreationTime, docs[j]._creationTime);
      assert.ok(
        summary._creationTime > lastCreation,
        "Backfill did not create summaries in canonical order",
      );
      lastCreation = summary._creationTime;
      assert.equal(Boolean(grant), docs[j].isPublished);
      if (grant) {
        assert.equal(grant._id, summary.grantId);
        assert.equal(grant.productId, ids[j]);
        assert.equal(grant.summaryId, summary._id);
      }
      for (const [kind, row] of [
        ["summaries", summary],
        ["grants", grant],
      ]) {
        if (row)
          sizes[kind].push([
            getDocumentSize(row),
            Buffer.byteLength(JSON.stringify(row)),
          ]);
      }
    }
  }
  derivedSizes = Object.fromEntries(
    Object.entries(sizes).map(([k, values]) => [
      k,
      {
        convexValueBytes: distribution(values.map((v) => v[0])),
        jsonBytes: distribution(values.map((v) => v[1])),
      },
    ]),
  );
  console.log(
    `Integrated rebuild and audit: ${migration.steps} steps, ${migration.readyCounts.summaries} summaries, ${migration.readyCounts.grants} grants`,
  );
}
const finishLogs = observeExecutions(origin, config.adminKey);
const cases = [];
const markers = {};
const fixtureInputs = [];
const slugFor = new Map(rows.map((p) => [p._id, p.slug]));
let detailSlug;
const recordCase = ({ path, args }) => {
  if (path === "products:getBySlug") detailSlug = args.slug;
  fixtureInputs.push({
    path,
    args: {
      ...args,
      ...(args.id && { id: slugFor.get(args.id) }),
      ...(args.ids && { ids: args.ids.map((id) => slugFor.get(id)) }),
    },
  });
  cases.push({
    path,
    size: args.paginationOpts?.numItems ?? null,
    ids: [...recent],
  });
};
const markNatural = async (boundary) => {
  assert.equal(await query("health:ping", {}), "ok");
  markers[boundary] = recent.at(-1);
};
let queries, synchronization, executions;
try {
  queries = await measureQueries({
    query,
    rows,
    categories,
    settings,
    recordCase,
    paired: true,
    detailSlug: process.env.RICHTIME_PERF_DETAIL,
  });
  console.log("Stable traversal, query and search evaluations completed");
  const r = rows.find((p) => p.slug === detailSlug);
  const fields = [
    "categoryId",
    "name",
    "description",
    "price",
    "oldPrice",
    "stock",
    "colors",
    "images",
    "amazonUrl",
    "jumiaUrl",
    "isOffer",
    "isActive",
  ];
  await admin("catalog:saveProduct", {
    id: r._id,
    data: {
      ...Object.fromEntries(
        fields.filter((k) => Object.hasOwn(r, k)).map((k) => [k, r[k]]),
      ),
      price: r.price + 1,
    },
  });
  synchronization = await stressSync({
    query,
    admin,
    rows,
    categories,
    markNatural,
    legacyWrite,
    paired: true,
  });
  console.log(
    "Interrupted, reversed, and natural category transitions checked",
  );
} finally {
  executions = await finishLogs(
    cases,
    synchronization?.naturalActivation,
    markers,
  );
}
const { checkWrites } = await import("./compact/check-writes.mjs");
const writes = [];
const finishWrites = observeExecutions(origin, config.adminKey);
let writeChecks, measuredWrites;
try {
  writeChecks = await checkWrites({
    admin,
    query,
    rows,
    categories,
    compact,
    legacyWrite,
    anonymousMutation,
    measure: measuredAdmin(writes),
  });
} finally {
  const logged = await finishWrites([], undefined, {}, writes);
  assert.equal(logged.failure, null);
  measuredWrites = logged.measuredWrites;
}
console.log(
  `Completed ${writeChecks.publicCheckpoints} public CRUD/fault checkpoints`,
);
const recovery = compact ? await recover({ admin, query, rows }) : undefined;
if (compact)
  queries.methodology.estimated =
    "Counterfactual full-product JSON for the same fixture candidates, NOT a compact read metric. Use correlated native I/O only.";
writeFileSync(
  join(cwd, "result.json"),
  JSON.stringify({
    date: new Date().toISOString(),
    node: process.version,
    platform: process.platform,
    convex: "1.51.2",
    backend: config.backendVersion,
    liveVersion: nativeVersion.ok ? (await nativeVersion.text()).trim() : null,
    dataset,
    queries,
    synchronization,
    executions,
    variant,
    pair: process.env.RICHTIME_PERF_PAIR,
    workloadHash: process.env.RICHTIME_PERF_HASH,
    detailSlug,
    fixtureInputs,
    derivedSizes,
    migration,
    recovery,
    writeChecks,
    measuredWrites,
    traffic: estimateTraffic({ dataset, queries, synchronization, executions }),
  }),
  { flag: "wx" },
);
