import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, URL } from "node:url";

// Fail before installation if any reviewed baseline module changes, including
// an otherwise read-only module gaining a writer. Ignore checkout line endings.
const baseline = {
  "catalog.ts":
    "68759a1140211de0c886d4594e8e5c1abd8608c69c982ab735e8f5169d9eedaf",
  "categories.ts":
    "488b72c0b19f672dbc4084b23dd70c40bf20e2bcc2164d87828843e208024c95",
  "fields.ts":
    "a0c0d7396d5bec5cbdb61c8b9ad52d102159dc20e106bc0201f97899a863f879",
  "health.ts":
    "108416a0f72f5fac44e2bcc0a696c4a414701f1628a86a0cf51c920fb6aa3739",
  "products.ts":
    "4e9b0b9463a3efce28a43ddeba8bfb27a88615a6cec3feb5686a995f8425240b",
  "publicRead.ts":
    "f88591aa568f7baaac00e0267739c78a00d90e21b1d76153a50c760ea056e1e1",
  "schema.ts":
    "08e1fc8c64de18072cdd879d11e47551605f8f3a0e78528a8cc0c73e006f25a2",
  "settings.ts":
    "0c629469142777d633bfe212d6e70ed7bc1b5c1858c8bfb46b6da0833100857f",
  "validation.ts":
    "1ee2061f3c03a081bbaf4903256ee7e3d832d843f0a307c15b729c5c09768b56",
  // Original 04.4 fixtures and their paired-run empty-table / visibility probes.
  "perfFixture.js": [
    "48c61f0ef4d3a72f5afcebf126bb523c9454b00de8f07a617649fd7735710b4a",
    "b201a0a8dc2a8c6b99b3744b3d427242304d810f141b98103b35da94d5b27354",
  ],
  "perfSync.js": [
    "887ac26fde066d95077ceec092a0dc5d823cca8fb976ad2551663eb5f3e5f128",
    "d5fbc0d3c5386c7950a0e6ccae76b3f2715be77bae674240c0b44dd436d25ded",
  ],
};

const modules = [
  "compactTables",
  "compactProjection",
  "compactMutation",
  "compactRead",
  "compactFixture",
];
const text = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

function compactProducts(source) {
  // Keep the actual registration and full-document detail handler, rather
  // than registering a duplicate baseline function under a different module.
  const detail = source.slice(
    source.indexOf("export const getBySlug ="),
    source.indexOf("export const listRelated ="),
  );
  let cards = source.replace(detail, "/* canonical detail */");
  cards = cards
    .replace(
      'const p = await ctx.db.get("products", id),\n      reader = productReader(ctx);\n    if (!p || !(await reader.visible(p))) return [];',
      "const reader = summaryReader(ctx);\n    const p = await reader.byId(id);\n    if (!p) return [];",
    )
    .replace(
      'const rows = await Promise.all(\n      [...new Set(ids)].map((id) => ctx.db.get("products", id)),\n    );\n    return productReader(ctx).summaries(rows.filter((p) => p !== null));',
      "return summaryReader(ctx).favorites(new Set(ids));",
    )
    .replaceAll('.query("products")', '.query("productSummaries")')
    .replaceAll("productReader(", "summaryReader(")
    .replace("r._id !== id", "r.productId !== id");
  assert.doesNotMatch(cards, /(?:get|query)\("products"/);
  return (
    'import { summaryReader } from "./compactRead";\n' +
    cards.replace("/* canonical detail */", detail)
  );
}

/** Install only into a newly copied, not-yet-started performance project. */
export function installCompact(root, dir) {
  const workspace = realpathSync(
    fileURLToPath(new URL("../../../", import.meta.url)),
  );
  assert.equal(realpathSync(root), workspace);
  const fixture = resolve(dir);
  const parent = join(workspace, ".convex");
  const target = join(fixture, "convex");
  assert.equal(dirname(fixture), parent);
  assert.match(basename(fixture), /^perf-test-[\w-]+$/);
  for (const path of [parent, fixture, target])
    assert.equal(realpathSync(path), path, "Redirected fixture path");
  for (const name of [".convex", ".env.local"])
    assert.ok(!existsSync(join(fixture, name)), "Expected an unused fixture");

  const optional = ["compactAdversary.js", "perfIdentity.js"];
  const allowed = new Set([
    ...Object.keys(baseline),
    ...optional,
    "_generated",
    "tsconfig.json",
  ]);
  const files = new Map();
  for (const name of readdirSync(target)) {
    assert.ok(allowed.has(name), `Unreviewed copied module: ${name}`);
    const path = join(target, name);
    assert.equal(realpathSync(path), path, `Redirected fixture input: ${name}`);
    if (name === "_generated" || name === "tsconfig.json") continue;
    const stat = lstatSync(path);
    assert.ok(
      stat.isFile() && stat.nlink === 1,
      `Not a private fixture file: ${name}`,
    );
    files.set(name, text(path));
  }
  for (const [name, reviewed] of Object.entries(baseline)) {
    assert.ok(files.has(name), `Missing fixture input: ${name}`);
    const hash = createHash("sha256").update(files.get(name)).digest("hex");
    assert.ok(
      [reviewed].flat().includes(hash),
      `Review changed baseline: ${name} (${hash})`,
    );
  }
  if (files.has("compactAdversary.js")) {
    assert.equal(
      files.get("compactAdversary.js"),
      text(join(workspace, "tests/performance/compact/adversary.mjs")),
      "Unexpected adversary fixture",
    );
  }
  if (files.has("perfIdentity.js"))
    assert.doesNotMatch(files.get("perfIdentity.js"), /\b\w*[Mm]utation\w*\b/);

  const replacements = new Map([
    ["products.ts", compactProducts(files.get("products.ts"))],
    [
      "schema.ts",
      'import { compactTables } from "./compactTables";\n' +
        files
          .get("schema.ts")
          .replace(
            "export default defineSchema({",
            "export default defineSchema({\n  ...compactTables,",
          ),
    ],
  ]);
  for (const name of [
    "catalog.ts",
    "perfFixture.js",
    "perfSync.js",
    "compactAdversary.js",
  ]) {
    if (!files.has(name)) continue;
    const source = files.get(name);
    const registration = 'from "./_generated/server"';
    assert.equal(
      source.split(registration).length,
      2,
      `Review mutation registration: ${name}`,
    );
    replacements.set(
      name,
      source.replace(registration, 'from "./compactMutation"'),
    );
  }
  const additions = modules.map((name) => [
    join(target, `${name}.ts`),
    text(fileURLToPath(new URL(`model/${name}.ts.template`, import.meta.url))),
  ]);
  for (const [path, source] of additions)
    writeFileSync(path, source, { flag: "wx" });
  for (const [name, source] of replacements)
    writeFileSync(join(target, name), source);
}
