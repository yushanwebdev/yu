import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { courses } from "./courses.ts";
import { previews } from "./internal/previews.client.ts";

test("every certificate has a current inline preview", () => {
  const hint = "Run npm run rebuild:certificates after updating the certificates.";
  const originals = createHash("sha256");
  assert.equal(previews.length, courses.length, hint);
  for (const [index, { id }] of courses.entries()) {
    originals.update(id).update(readFileSync("static/assets/certifications/" + id + ".webp"));
    const preview = previews[index];
    assert.equal(preview.id, id, hint);
    assert.ok(preview.width > 0 && preview.height > 0, hint);
    assert.equal(Buffer.from(preview.data, "base64").toString("ascii", 8, 12), "WEBP", hint);
  }
  const source = readFileSync(new URL("./internal/previews.client.ts", import.meta.url), "utf8");
  assert.ok(source.includes("// Sources: " + originals.digest("hex")), hint);
});
