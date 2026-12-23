import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import kit from "../src/shared/design-system/tokens.json" with { type: "json" };

const folder = process.argv[2];
if (!folder) {
  throw new Error("Supply the path to the YU brand kit directory.");
}
assert.deepEqual(JSON.parse(readFileSync(join(folder, "tokens.json"), "utf8")), kit);
