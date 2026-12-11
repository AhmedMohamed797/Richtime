import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const checkpoint = "71674a0cbda9a7125c82adb7cfd4f5dd45319c2a";
const inputs = ["convex", "shared", "convex.json", "package.json"];

function readTree(root, paths) {
  const files = new Map();
  function visit(path) {
    const absolute = join(root, path);
    const stat = lstatSync(absolute);
    if (stat.isDirectory()) {
      for (const entry of readdirSync(absolute)) visit(`${path}/${entry}`);
    } else {
      assert.ok(
        stat.isFile(),
        `Unexpected redirected or non-file input: ${path}`,
      );
      files.set(path, readFileSync(absolute));
    }
  }
  paths.forEach(visit);
  return files;
}

export function fingerprint(files) {
  const hash = createHash("sha256");
  for (const path of [...files.keys()].sort()) {
    const bytes = files.get(path);
    hash.update(`${path}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest("hex");
}

export function application(root, variant) {
  assert.ok(["baseline", "integrated"].includes(variant));
  if (variant === "integrated") {
    const files = readTree(root, inputs);
    for (const name of ["catalogMaintenance", "summaryProjection"])
      assert.ok(files.has(`convex/${name}.ts`), `Missing integrated ${name}`);
    return files;
  }
  const git = (args) => execFileSync("git", args, { cwd: root });
  const entries = git(["ls-tree", "-rz", checkpoint, "--", ...inputs])
    .toString("utf8")
    .split("\0")
    .filter(Boolean);
  const files = new Map();
  for (const entry of entries) {
    const match = /^100644 blob ([0-9a-f]{40})\t([\w./-]+)$/.exec(entry);
    assert.ok(
      match && !match[2].split("/").includes(".."),
      "Unexpected Git entry",
    );
    files.set(match[2], git(["cat-file", "blob", match[1]]));
  }
  assert.ok(
    files.has("convex/schema.ts") && !files.has("convex/summaryProjection.ts"),
  );
  return files;
}

export function workload(root) {
  return fingerprint(
    readTree(root, [
      "package-lock.json",
      "tests/local-public/cleanup.mjs",
      "tests/performance",
    ]),
  );
}
