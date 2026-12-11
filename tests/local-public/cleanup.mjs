import { realpathSync } from "node:fs";
import { rm } from "node:fs/promises";
import { basename, dirname } from "node:path";

export async function removeFixture(dir, parent, prefix) {
  if (
    dirname(dir) !== realpathSync(parent) ||
    realpathSync(dir) !== dir ||
    !basename(dir).startsWith(prefix)
  ) {
    throw Error("Refusing to remove an unexpected fixture path");
  }
  // Windows may briefly retain a handle after the CLI's child has exited.
  await rm(dir, { recursive: true, maxRetries: 10, retryDelay: 250 });
}
