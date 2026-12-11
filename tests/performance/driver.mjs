import assert from "node:assert/strict";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, URL } from "node:url";
import { parseEnv } from "node:util";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { categorySpecs, makeProduct, productCount } from "./dataset.mjs";
import { describeDocuments } from "./documents.mjs";
import { observeExecutions } from "./executions.mjs";
import { measureQueries } from "./queries.mjs";
import { stressSync } from "./synchronization.mjs";
import { estimateTraffic } from "./traffic.mjs";

const { fetch, Headers, AbortSignal } = globalThis;

const cwd = realpathSync(process.cwd());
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
assert.ok(config.deploymentName.startsWith("anonymous-") && config.adminKey);
assert.equal(selection.CONVEX_DEPLOYMENT, `anonymous:${config.deploymentName}`);
const origin = `http://127.0.0.1:${config.ports.cloud}`;
assert.equal(selection.VITE_CONVEX_URL, origin);
const instance = await fetch(`${origin}/instance_name`, { redirect: "error" });
assert.ok(instance.ok);
assert.equal(await instance.text(), config.deploymentName);
const nativeVersion = await fetch(`${origin}/version`, { redirect: "error" });

const recent = [];
function client(track) {
  return new ConvexHttpClient(origin, {
    logger: false,
    fetch: (url, init) => {
      assert.equal(new URL(url).origin, origin);
      const headers = new Headers(init?.headers);
      if (track) {
        const id = randomBytes(8).toString("hex");
        headers.set("convex-request-id", id);
        recent.push(id);
        if (recent.length > 6) recent.shift();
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
const privateClient = client(false),
  publicClient = client(true);
privateClient.setAdminAuth(config.adminKey);
const admin = (path, args) =>
  privateClient.function(makeFunctionReference(path), undefined, args);
const query = (path, args) =>
  publicClient.query(makeFunctionReference(path), args);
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
const { categories, settings } = await admin("perfFixture:initialize", {
  specs: categorySpecs,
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
  `Isolated fixture verified: ${rows.length} products, ${dataset.imageReferences} references, ${dataset.eligible} eligible`,
);
const finishLogs = observeExecutions(origin, config.adminKey);
const cases = [];
const markers = {};
let detailSlug;
const recordCase = ({ path, args }) => {
  if (path === "products:getBySlug") detailSlug = args.slug;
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
    data: Object.fromEntries(
      fields.filter((k) => Object.hasOwn(r, k)).map((k) => [k, r[k]]),
    ),
  });
  synchronization = await stressSync({
    query,
    admin,
    rows,
    categories,
    markNatural,
  });
} finally {
  executions = await finishLogs(
    cases,
    synchronization?.naturalActivation,
    markers,
  );
}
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
    traffic: estimateTraffic({ dataset, queries, synchronization, executions }),
  }),
  { flag: "wx" },
);
