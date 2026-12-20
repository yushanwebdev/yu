import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { isBuiltin } from "node:module";
import { posix } from "node:path";
import ts from "typescript";

// Apply the same policy to type imports, re-exports and literal dynamic imports.
function allowed(file: string, specifier: string) {
  const relative = /^\.\.?\//.test(specifier);
  const target = posix.join(posix.dirname(file), specifier);
  if (file.startsWith("modules/")) {
    return relative && target.startsWith("modules/") && target.endsWith(".js");
  }
  // Go through the framework's public entry point. Page templates may use
  // shared libraries, but shared libraries must never import a page.
  return specifier === "#yuweb" || isBuiltin(specifier) ||
    (relative && target.startsWith("lib/") && target.endsWith(".ts"));
}

function check(file: string, source: string) {
  return ts.preProcessFile(source, true, true).importedFiles
    .filter(dep => !allowed(file, dep.fileName))
    .map(dep => `${file}: forbidden import ${dep.fileName}`);
}

test("browser modules stay local and server code uses the public framework API", () => {
  const files = ["site.config.ts"];
  for (const root of ["lib", "modules", "routes"]) {
    for (const path of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (path.endsWith(".ts")) { files.push(root + "/" + path.replaceAll("\\", "/")); }
    }
  }
  assert.deepEqual(files.flatMap(file => check(file, readFileSync(file, "utf8"))), []);
});

test("boundary checks reject cross-layer imports including normalized paths", () => {
  assert.equal(check("modules/home.ts", 'import type { T } from "node:fs";').length, 1);
  assert.equal(check("modules/home.ts", 'import("./sub/../../lib/layout.js")').length, 1);
  assert.equal(check("lib/layout.ts", 'export * from "../routes/index.ts";').length, 1);
  assert.equal(check("routes/index.ts", 'import "../vendor/yuweb/src/html.ts";').length, 1);
  assert.deepEqual(check("modules/home.ts", 'import("./dom.js")'), []);
});
