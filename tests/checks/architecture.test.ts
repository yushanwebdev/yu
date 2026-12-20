import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { isBuiltin } from "node:module";
import { dirname, posix, resolve } from "node:path";
import { parseSync, Visitor } from "oxc-parser";
import { ResolverFactory } from "oxc-resolver";

const resolver = new ResolverFactory({
  conditionNames: ["node", "import"],
  extensionAlias: { ".js": [".ts"] },
});

// Apply the same policy to type imports, re-exports and literal dynamic imports.
function allowed(file: string, specifier: string) {
  const relative = /^\.\.?\//.test(specifier);
  const target = posix.join(posix.dirname(file), specifier);
  if (file.startsWith("modules/")) {
    return relative && target.startsWith("modules/") && target.endsWith(".js");
  }
  // Go through the framework's public entry point. Page templates may use
  // shared libraries, but shared libraries must never import a page.
  return (
    specifier === "#yuweb" ||
    isBuiltin(specifier) ||
    (relative && target.startsWith("lib/") && target.endsWith(".ts"))
  );
}

function check(file: string, source: string) {
  const parsed = parseSync(file, source);
  const errors = parsed.errors.map((error) => file + ": " + error.message);
  function inspect(specifier: string) {
    if (!allowed(file, specifier)) {
      errors.push(file + ": forbidden import " + specifier);
      return;
    }
    if (isBuiltin(specifier)) {
      return;
    }
    const target = resolver.sync(resolve(dirname(file)), specifier);
    const expected =
      specifier === "#yuweb"
        ? resolve("vendor/yuweb/src/index.ts")
        : resolve(dirname(file), specifier.replace(/\.js$/, ".ts"));
    if (target.path !== expected) {
      errors.push(
        file + ": unexpected resolution for " + specifier + " (" + (target.error ?? target.path) + ")",
      );
    }
  }
  new Visitor({
    ImportDeclaration(node) {
      inspect(node.source.value);
    },
    ExportAllDeclaration(node) {
      inspect(node.source.value);
    },
    ExportNamedDeclaration(node) {
      if (node.source) {
        inspect(node.source.value);
      }
    },
    TSImportType(node) {
      inspect(node.source.value);
    },
    TSExternalModuleReference(node) {
      inspect(node.expression.value);
    },
    ImportExpression(node) {
      if (node.source.type === "Literal" && typeof node.source.value === "string") {
        inspect(node.source.value);
      } else {
        errors.push(file + ": import() requires a string literal");
      }
    },
    CallExpression(node) {
      if (node.callee.type === "Identifier" && node.callee.name === "require") {
        errors.push(file + ": use ES module imports");
      }
    },
  }).visit(parsed.program);
  return errors;
}

test("browser modules stay local and server code uses the public framework API", () => {
  const files = ["site.config.ts"];
  for (const root of ["lib", "modules", "routes"]) {
    for (const path of readdirSync(root, { recursive: true, encoding: "utf8" })) {
      if (path.endsWith(".ts")) {
        files.push(root + "/" + path.replaceAll("\\", "/"));
      }
    }
  }
  assert.deepEqual(
    files.flatMap((file) => check(file, readFileSync(file, "utf8"))),
    [],
  );
});

test("boundary checks reject cross-layer imports including normalized paths", () => {
  assert.equal(check("modules/home.ts", 'import type { T } from "node:fs";').length, 1);
  assert.equal(check("modules/home.ts", 'import("./sub/../../lib/layout.js")').length, 1);
  assert.equal(check("lib/layout.ts", 'export * from "../routes/index.ts";').length, 1);
  assert.equal(check("routes/index.ts", 'import "../vendor/yuweb/src/html.ts";').length, 1);
  assert.deepEqual(check("modules/home.ts", 'import("./dom.js")'), []);
});

test("resolve real source files and reject missing or computed dependencies", () => {
  assert.deepEqual(check("lib/layout.ts", 'import { html } from "#yuweb"'), []);
  assert.deepEqual(check("modules/home.ts", 'export { required } from "./dom.js"'), []);
  assert.equal(check("modules/home.ts", 'import("./missing.js")').length, 1);
  assert.equal(check("modules/home.ts", "import(name)").length, 1);
  assert.equal(check("modules/home.ts", 'type T = import("node:fs").Stats').length, 1);
  assert.equal(check("modules/home.ts", 'require("../lib/content.ts")').length, 1);
  assert.ok(check("modules/home.ts", "import {").length > 0);
});
