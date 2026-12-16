import assert from "node:assert/strict";
import {
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { Buffer } from "node:buffer";
import { crc32, deflateSync } from "node:zlib";
import { spawnSync } from "node:child_process";
import { basename, join } from "node:path";
import { realpathSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseEnv } from "node:util";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { ConvexHttpClient } from "convex/browser";
import { convexToJson } from "convex/values";
import { URL } from "node:url";
const env = process.env,
  dir = realpathSync(process.cwd()),
  vault = realpathSync(env.DRILL_VAULT);
assert.equal(dir, env.DRILL_DIR);
assert.match(basename(dir), /^restore-test-/);
assert.match(basename(vault), /^richtime-drill-/);
const stage = (s) => writeFileSync("stage", s);
stage("identity");
const cfg = JSON.parse(readFileSync(".convex/local/default/config.json"));
const selected = parseEnv(readFileSync(".env.local", "utf8"));
assert.equal(cfg.deploymentName, "anonymous-recovery-" + env.DRILL_NONCE);
assert.equal(cfg.cloudProjectId, undefined);
assert.equal(selected.CONVEX_DEPLOYMENT, "anonymous:" + cfg.deploymentName);
assert.equal(String(cfg.ports.cloud), env.DRILL_PORT);
assert(![3210, 3211, 5173, 4173].includes(cfg.ports.cloud));
const origin = "http://127.0.0.1:" + cfg.ports.cloud;
assert.equal(selected.VITE_CONVEX_URL, origin);
const local = (url, init) => {
  assert.equal(new URL(url).origin, origin);
  return globalThis.fetch(url, { ...init, redirect: "error" });
};
assert.equal(
  await (await local(origin + "/instance_name")).text(),
  cfg.deploymentName,
);
function client(subject) {
  const c = new ConvexHttpClient(origin, { logger: false, fetch: local });
  if (subject !== null)
    c.setAdminAuth(
      cfg.adminKey,
      subject
        ? {
            subject,
            issuer: "https://fixture.invalid",
            tokenIdentifier: "fixture-" + subject,
          }
        : undefined,
    );
  return c;
}
const server = client(),
  guest = client(null);
const call = (name, args = {}) => server.function(name, undefined, args);
assert.equal(await call("identity:check"), env.DRILL_NONCE);
// The native Windows CLI can leave its Node executor holding the scratch
// directory open. Record only children of this nonce-bound backend.
process.on("exit", () => {
  const result = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      `
 $backend=Get-CimInstance Win32_Process -Filter "Name='convex-local-backend.exe'" | Where-Object { $_.CommandLine.Contains('anonymous-recovery-'+$env:DRILL_NONCE) }
 if (@($backend).Count -eq 1) {
 Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.ParentProcessId -eq $backend.ProcessId -and $_.CommandLine -match 'local.cjs.*--ipc-path' } | ForEach-Object { "$($_.ProcessId) $($_.ParentProcessId)" }
 }`,
    ],
    { windowsHide: true, encoding: "utf8" },
  );
  if (result.status === 0) writeFileSync("executors", result.stdout);
});
const inspect = () => call("drill:inspect");
const initial = await inspect();
assert(Object.values(initial).every((rows) => rows.length === 0));
function cli(...args) {
  const proc = spawnSync(
    process.execPath,
    [
      join(import.meta.dirname, "../../node_modules/convex/bin/main.js"),
      ...args,
    ],
    {
      encoding: "utf8",
      windowsHide: true,
      timeout: 60000,
      env: { ...env, CONVEX_DEPLOYMENT: selected.CONVEX_DEPLOYMENT },
    },
  );
  if (proc.status !== 0) {
    const hint = String(proc.stderr).match(
      /EPERM|EACCES|invalid|failed|Missing|Unsupported|already exists|must be|not found|could not|cannot|conflict|deployment|component|not running|unknown|schema|empty|fetch failed|forbidden/gi,
    );
    stage("cli " + args[0] + " " + (hint ?? []).join(" ").slice(0, 100));
    throw Error("CLI failure");
  }
  return proc.stdout;
}
const sessions = () =>
  JSON.parse(
    cli("data", "sessions", "--component", "auth", "--format", "json").trim() ||
      "[]",
  );
stage("empty component");
assert.equal(sessions().length, 0);
const stats = async (kind) => {
  let s = await call("catalogMaintenance:" + kind + "StatsBegin");
  for (let n = 0; n < 20 && s.status === "running"; n++)
    s = await call("catalogMaintenance:" + kind + "StatsStep", { limit: 4 });
  return s.status;
};
const hash = (b) => createHash("sha256").update(b).digest("hex");
function word(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, b) {
  const data = Buffer.concat([Buffer.from(type), b]);
  return Buffer.concat([word(b.length), data, word(crc32(data))]);
}
function png(n) {
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk(
      "IHDR",
      Buffer.concat([word(1), word(1), Buffer.from([8, 2, 0, 0, 0])]),
    ),
    chunk("IDAT", deflateSync(Buffer.from([0, n, 255 - n, 96]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
const keys = [0, 1].map((i) =>
  Buffer.from(env.DRILL_KEYS.slice(i * 64, i * 64 + 64), "hex"),
);
function seal(data, key) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}
function open(blob, key) {
  const d = createDecipheriv("aes-256-gcm", key, blob.subarray(0, 12));
  d.setAuthTag(blob.subarray(12, 28));
  return Buffer.concat([d.update(blob.subarray(28)), d.final()]);
}
const check = (b) => {
  const zip = Buffer.from(b.archive, "base64");
  assert.equal(hash(zip), b.zipHash);
  assert.equal(b.files.length, 26);
  assert.equal(b.manifest.length, 26);
  assert.equal(new Set(b.manifest.map((x) => x.id)).size, 26);
  for (const [i, item] of b.manifest.entries()) {
    const file = Buffer.from(b.files[i], "base64");
    assert.equal(hash(file), item.sha256);
    assert.equal(file.length, item.bytes);
    assert.equal(item.id, "recovery/img-" + i);
    assert.equal(item.name, i + ".png");
    assert(file.equals(png(i)));
  }
  return zip;
};
const copy = (i) => join(vault, "copy" + i + ".enc");
const archive = join(vault, "catalog.zip");
const report = {};
const elapsed = (t) => Math.round(performance.now() - t);
if (env.DRILL_ROLE === "source") {
  stage("seed");
  const originals = join(vault, "originals");
  mkdirSync(originals);
  for (let i = 0; i < 26; i++)
    writeFileSync(join(originals, i + ".png"), png(i));
  const files = Array.from({ length: 26 }, (_, i) =>
    readFileSync(join(originals, i + ".png")),
  );
  await call("drill:seed", { sizes: files.map((x) => x.length) });
  assert.equal(await stats("rebuild"), "ready");
  assert.equal(await stats("verify"), "verified");
  const snapshot = await inspect();
  const users = snapshot.users.map((u) =>
    JSON.stringify({ userId: u._id, component: "authGoogle" }),
  );
  const file = join(vault, "sessions.jsonl");
  writeFileSync(file, users.join("\n") + "\n");
  stage("synthetic sessions");
  cli("import", "--component", "auth", "--table", "sessions", "--yes", file);
  const auth = sessions();
  assert.equal(auth.length, 2);
  assert.equal(snapshot.publicationGrants.length, 7);
  stage("native export");
  const start = performance.now();
  cli("export", "--include-file-storage", "--path", archive);
  const zip = readFileSync(archive);
  assert.equal(zip.readUInt32LE(), 0x04034b50);
  report.exportMs = elapsed(start);
  report.zipBytes = zip.length;
  stage("seal");
  const bundle = {
    snapshot,
    auth,
    archive: zip.toString("base64"),
    zipHash: hash(zip),
    files: files.map((b) => b.toString("base64")),
    manifest: files.map((b, i) => {
      const a = snapshot.mediaAssets.find(
        (x) => x.publicId === "recovery/img-" + i,
      );
      return {
        name: i + ".png",
        id: a.publicId,
        immutable: a.providerAssetId,
        version: a.providerVersion,
        sha256: hash(b),
        bytes: a.bytes,
        targets:
          a.assetType === "category"
            ? snapshot.categories.filter((c) => c.image).map((c) => c._id)
            : [a.referenceId],
      };
    }),
  };
  check(bundle);
  const data = Buffer.from(JSON.stringify(bundle));
  for (const [i, k] of keys.entries()) {
    const enc = seal(data, k);
    writeFileSync(copy(i), enc);
    assert(open(readFileSync(copy(i)), k).equals(data));
    report.encryptedBytes = enc.length;
  }
  report.originalBytes = files.reduce((n, f) => n + f.length, 0);
  report.backupMs = elapsed(start);
} else {
  assert(["target", "logical"].includes(env.DRILL_ROLE));
  stage("negative controls");
  const blob = readFileSync(copy(0)),
    damaged = Buffer.from(blob);
  damaged[32] ^= 1;
  assert.throws(() => open(damaged, keys[0]));
  assert.throws(() => open(blob.subarray(0, -1), keys[0]));
  assert.throws(() => open(blob, keys[1]));
  const test = JSON.parse(open(blob, keys[0]));
  assert.throws(() => check({ ...test, archive: test.archive.slice(0, -8) }));
  assert.throws(() => check({ ...test, files: test.files.slice(1) }));
  assert.throws(() =>
    check({ ...test, files: [test.files[1], ...test.files.slice(1)] }),
  );
  assert.deepEqual(await inspect(), initial);
  stage("recover");
  const start = performance.now();
  const data = open(readFileSync(copy(1)), keys[1]);
  assert(data.equals(open(blob, keys[0])));
  const b = JSON.parse(data),
    zip = check(b);
  const recovered = join(vault, env.DRILL_ROLE);
  mkdirSync(recovered);
  const path = join(recovered, "restore.zip");
  if (env.DRILL_ROLE === "logical") {
    stage("logical ZIP");
    const tables = { ...b.snapshot, "_components/auth/sessions": b.auth };
    for (const name of [
      "auth/createdUserIds",
      "auth/refreshTokens",
      "auth/ttlConfig",
      "authGoogle/accounts",
      "authGoogle/tickets",
      "authGoogle/authorizationRequests",
    ])
      tables["_components/" + name] = [];
    const lines = Object.fromEntries(
      Object.entries(tables).map(([name, docs]) => [
        name + "/documents.jsonl",
        docs.map((x) => JSON.stringify(convexToJson(x))).join("\n"),
      ]),
    );
    const output = spawnSync(
      "pwsh.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        `
$ErrorActionPreference='Stop'
. $env:DRILL_PACKER
$archive=New-LogicalArchive ([Console]::In.ReadToEnd())
[Console]::Write([Convert]::ToBase64String($archive.bytes))
`,
      ],
      {
        input: Buffer.from(JSON.stringify(lines)).toString("base64"),
        encoding: "utf8",
        env: { ...env, DRILL_PACKER: join(import.meta.dirname, "archive.ps1") },
        windowsHide: true,
      },
    );
    assert.equal(output.status, 0);
    const packed = Buffer.from(output.stdout, "base64");
    report.zipBytes = packed.length;
    writeFileSync(path, packed, { flag: "wx" });
    assert.equal(hash(readFileSync(path)), hash(packed));
  } else {
    writeFileSync(path, zip, { flag: "wx" });
    assert.equal(hash(readFileSync(path)), b.zipHash);
  }
  for (const [i, m] of b.manifest.entries())
    writeFileSync(join(recovered, m.name), Buffer.from(b.files[i], "base64"), {
      flag: "wx",
    });
  stage("native import");
  const t = performance.now();
  cli("import", "--yes", path);
  report.importMs = elapsed(t);
  stage("compare");
  const restored = await inspect();
  assert.equal(restored.catalogReadState[0].stage, "closed");
  for (const name of Object.keys(initial)) {
    stage("compare " + name);
    assert.deepEqual(restored[name], b.snapshot[name]);
  }
  stage("auth component");
  assert.deepEqual(sessions(), b.auth);
  stage("manifest");
  for (const m of b.manifest) {
    const a = restored.mediaAssets.find((x) => x.publicId === m.id);
    assert.equal(hash(readFileSync(join(recovered, m.name))), m.sha256);
    assert.equal(a.bytes, m.bytes);
    assert.equal(a.providerAssetId, m.immutable);
    assert.equal(a.providerVersion, m.version);
    assert.equal(a.status, "attached");
    assert.equal(a.referenceCount, m.targets.length);
    assert(m.targets.includes(a.referenceId));
    assert.equal(a.ownerUserId, restored.users[0]._id);
    assert.equal(a.format, "png");
    assert.equal(a.width, 1);
    assert.equal(a.height, 1);
    for (const id of m.targets) {
      const row = [...restored.products, ...restored.categories].find(
        (x) => x._id === id,
      );
      const images =
        id === "site"
          ? [restored.siteSettings[0].bannerImage]
          : (row.images ?? [row.image]);
      const index = images.findIndex((x) => x.publicId === m.id);
      assert(index >= 0);
      assert.equal(images[index].secureUrl, a.secureUrl);
      assert.equal(images[index].sortOrder, index);
      assert.equal(images[index].isPrimary, index === 0);
    }
  }
  stage("verify publication");
  assert.equal((await call("catalogMaintenance:status")).mode, "closed");
  const opts = { paginationOpts: { numItems: 20, cursor: null } };
  const query = (name, args = {}) => guest.query("products:" + name, args);
  assert.equal((await query("listLatest", opts)).page.length, 0);
  let state = await call("catalogMaintenance:begin", { operation: "verify" });
  for (let i = 0; i < 16 && !["ready", "failed"].includes(state.stage); i++)
    state = await call("catalogMaintenance:step");
  assert.equal(state.stage, "ready");
  assert.equal(state.counts.issues, 0);
  assert.equal(state.counts.grants, 7);
  stage("counter verification");
  assert.equal(await stats("verify"), "verified");
  await call("drill:drift");
  assert.equal(await stats("verify"), "mismatch");
  assert.equal(await stats("rebuild"), "ready");
  assert.equal(await stats("verify"), "verified");
  assert.equal((await call("catalogMaintenance:activate")).mode, "compact");
  stage("access");
  const dashboard = (c) => c.query("products:dashboardMetrics", {});
  const identity = (u) => client(b.auth.find((s) => s.userId === u._id)._id);
  await assert.rejects(dashboard(guest), /UNAUTHENTICATED/);
  await assert.rejects(
    dashboard(identity(restored.users[1])),
    /UNAUTHORIZED_ADMIN/,
  );
  await assert.rejects(dashboard(client("revoked")), /UNAUTHENTICATED/);
  const dash = await dashboard(identity(restored.users[0]));
  assert.deepEqual(dash.metrics, {
    totalProducts: 12,
    publishedProducts: 7,
    outOfStockProducts: 2,
    activeOffers: 4,
  });
  assert.deepEqual(
    dash.categories.map((x) => [x.totalProducts, x.publishedProducts]),
    [
      [4, 4],
      [4, 3],
      [4, 0],
    ],
  );
  stage("storefront");
  const visible = restored.products
    .filter((x) => x.isPublished)
    .map((x) => x._id);
  const ids = restored.products.map((x) => x._id);
  const fav = await query("getByIds", { ids });
  assert.deepEqual(
    fav.map((x) => x.id),
    visible,
  );
  const found = [];
  let cursor = null;
  for (let n = 0; n < 10; n++) {
    const page = await query("listLatest", {
      paginationOpts: { numItems: 2, cursor },
    });
    found.push(...page.page.map((x) => x.id));
    if (page.isDone) break;
    cursor = page.continueCursor;
  }
  assert.deepEqual(found, [...visible].reverse());
  for (const i of [1, 2])
    assert.equal(await query("getBySlug", { slug: "sample-" + i }), null);
  assert.equal(
    (await query("getBySlug", { slug: "sample-0" })).images.length,
    2,
  );
  assert.equal((await query("listRelated", { id: ids[0] })).length, 3);
  assert.equal((await query("listOffers", opts)).page.length, 4);
  stage("search");
  const matches = await query("searchByName", { text: "Sample", ...opts });
  assert.deepEqual(matches.page.map((x) => x.id).sort(), [...visible].sort());
  report.recoveryMs = elapsed(start);
  report.rows = Object.values(restored).flat().length;
  report.authRows = b.auth.length;
  report.files = b.manifest.length;
}
stage("passed");
writeFileSync("report.json", JSON.stringify({ ...report, ok: true }));
