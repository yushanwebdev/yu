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
  const browser = file.endsWith(".client.ts");
  if (specifier === "#yuweb" || isBuiltin(specifier)) {
    return !browser;
  }
  if (file === "site.config.ts") {
    return specifier === "./tools/assets.ts";
  }
  if (!/^\.\.?\//.test(specifier) || specifier.includes("\\")) {
    return false;
  }
  const target = posix.join(posix.dirname(file), specifier);
  const [root, layer, feature, ...path] = target.split("/");
  const [, from, owner] = file.split("/");
  if (root !== "src" || target.endsWith(".test.ts")) {
    return false;
  }
  if (target === "src/shared/design-system/tokens.json") {
    return file === "src/routes/design.ts";
  }
  if (browser ? !target.endsWith(".client.js") : !target.endsWith(".ts") || target.endsWith(".client.ts")) {
    return false;
  }
  if (layer === "shared") {
    return true;
  }
  if (layer === "content") {
    return from !== "shared";
  }
  if (layer === "layouts") {
    return from === "layouts" || from === "routes";
  }
  if (layer !== "features") {
    return false;
  }
  if (from === "features") {
    return owner === feature;
  }
  if (from !== "routes" && from !== "layouts") {
    return false;
  }
  // Only a feature's index and top-level client entries are public.
  return path.length === 1 && (browser || path[0] === "index.ts");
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

test("application imports obey layer, feature and browser boundaries", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".ts") && !path.endsWith(".test.ts"))
    .map((path) => "src/" + path.replaceAll("\\", "/"));
  assert.ok(files.some((path) => path.endsWith(".client.ts")));
  assert.deepEqual(
    ["site.config.ts", ...files].flatMap((file) => check(file, readFileSync(file, "utf8"))),
    [],
  );
});

test("private feature files stay private even through normalized paths", () => {
  const bad = [
    ["src/routes/index.ts", "../features/career/employers.ts"],
    ["src/layouts/home.client.ts", "../features/hero/internal/wave-raster.client.js"],
    ["src/features/career/index.ts", "../writing/index.ts"],
    ["src/features/hero/wave.client.ts", "./internal/../../writing/cover-flow.client.js"],
    ["src/features/reader/index.ts", "../../layouts/base.ts"],
    ["src/shared/ui/icons.ts", "../../content/collection.ts"],
    ["src/content/collection.ts", "../features/hero/index.ts"],
    ["src/layouts/base.ts", "../routes/index.ts"],
    ["src/routes/index.ts", "../../vendor/yuweb/src/html.ts"],
    ["src/layouts/home.client.ts", "../content/collection.js"],
    ["src/layouts/design.client.ts", "../shared/design-system/tokens.json"],
    ["src/layouts/base.ts", "../features/hero/clock.client.ts"],
  ];
  for (const [file, specifier] of bad) {
    assert.match(check(file, `export * from "${specifier}"`)[0], /forbidden import/);
  }
});

test("reject missing, computed and Node dependencies in client code", () => {
  const file = "src/layouts/home.client.ts";
  assert.deepEqual(check(file, 'import("../features/writing/cover-flow.client.js")'), []);
  assert.deepEqual(check(file, 'export { required } from "../shared/lib/dom.client.js"'), []);
  for (const source of [
    'import("./missing.client.js")',
    "import(name)",
    'type T = import("node:fs").Stats',
    'require("./home.client.js")',
    'import type { T } from "node:fs";',
    'import { html } from "#yuweb";',
    "import {",
  ]) {
    assert.ok(check(file, source).length > 0, source);
  }
});
