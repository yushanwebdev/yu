import { createHash } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSync, Visitor } from "oxc-parser";
import { minifySync } from "oxc-minify";
import { transformSync } from "oxc-transform";
import { assetName, versionAssets } from "../src/shared/lib/assets.ts";
import { foundations } from "./brand.ts";

// Preserve the cascade without runtime CSS imports.
const sheets = {
  site: ["shared/design-system/tokens", "shared/design-system/base"],
  style: ["layouts/base", "shared/animation/transitions"],
  finish: ["shared/design-system/finish"],
  "floating-yu": ["features/navigation/floating-yu"],
  design: ["layouts/design"],
  home: [
    "features/hero/hero",
    "layouts/home",
    "features/writing/writing",
    "features/career/career",
    "features/certifications/certifications",
    "layouts/home-mobile",
    "shared/animation/syntax",
  ],
  reader: [
    "features/reader/reader",
    "features/type-specimen/specimen",
    "content/articles/tedx-colombo-2025/talks",
    "features/photo-viewer/photo-viewer",
    "layouts/article",
  ],
  adjustments: ["features/type-specimen/adjustments", "content/articles/finding-font/geometry"],
  cinema: ["content/articles/tedx-colombo-2025/cinema"],
};

const root = fileURLToPath(new URL("../", import.meta.url));
const target = "es2022";

// yuweb accepts flat entry names. Resolve each dependency against its original
// path first, including lazy imports, then link to the staged filename.
function compile(file: string, names: Map<string, string>, optimize: boolean) {
  const result = transformSync(file, readFileSync(file, "utf8"), { target });
  if (result.errors.length) {
    throw new Error(file + ": " + result.errors.map((e) => e.message).join("\n"));
  }
  const js = file.replace(/\.ts$/, ".js");
  const built = optimize ? minifySync(js, result.code, { module: true, compress: { target } }) : result;
  if (built.errors.length) {
    throw new Error(file + ": " + built.errors.map((e) => e.message).join("\n"));
  }
  let code = built.code;
  const parsed = parseSync(js, code);
  if (parsed.errors.length) {
    throw new Error(file + ": " + parsed.errors.map((e) => e.message).join("\n"));
  }
  const edits: Array<{ start: number; end: number; name: string }> = [];
  function link({ start, end }: { start: number; end: number }) {
    const specifier = code.slice(start + 1, end - 1);
    const source = resolve(dirname(file), specifier.replace(/\.js$/, ".ts"));
    const name = names.get(source);
    if (!name || !/^\.\.?\/.+\.client\.js$/.test(specifier)) {
      throw new Error(file + ": invalid browser import " + specifier);
    }
    edits.push({ start, end, name });
  }
  new Visitor({
    ImportDeclaration(node) {
      link(node.source);
    },
    ExportAllDeclaration(node) {
      link(node.source);
    },
    ExportNamedDeclaration(node) {
      if (node.source) {
        link(node.source);
      }
    },
    ImportExpression(node) {
      link(node.source);
    },
  }).visit(parsed.program);
  for (const { start, end, name } of edits.sort((a, b) => b.start - a.start)) {
    code = code.slice(0, start) + JSON.stringify("./" + name + ".js") + code.slice(end);
  }
  return code;
}

// Both yuweb dev and release builds load the site config in a fresh process.
// Only browser modules and public assets go into the isolated staging tree.
export function stageAssets(optimize: boolean) {
  const stage = mkdtempSync(join(root, ".yu-modules-"));
  process.once("exit", () => rmSync(stage, { recursive: true, force: true }));
  const assets = join(stage, "static");
  cpSync(join(root, "static"), assets, { recursive: true });
  mkdirSync(join(assets, "css"), { recursive: true });
  const modules = join(stage, "modules");
  mkdirSync(modules);
  const names = new Map<string, string>();
  for (const path of readdirSync(join(root, "src"), { recursive: true, encoding: "utf8" })) {
    if (!path.endsWith(".client.ts")) {
      continue;
    }
    const name = basename(path, ".client.ts");
    if ([...names.values()].includes(name)) {
      throw new Error("Duplicate client module name: " + name);
    }
    names.set(join(root, "src", path), name);
  }
  // Cloudflare lets browsers reuse CSS and JS for four hours. A new entry
  // URL is needed too, or it can keep importing the old viewer by name.
  const viewer = ["home", "design", "certifications", "previews"];
  const hash = createHash("sha256").update(target).update(String(optimize));
  for (const [file, name] of [...names].sort(([a], [b]) => a.localeCompare(b))) {
    if (viewer.includes(name)) {
      hash.update(name).update(readFileSync(file));
    }
  }
  for (const part of [...sheets.home, ...sheets.design]) {
    hash.update(readFileSync(join(root, "src", part + ".css")));
  }
  versionAssets(viewer, hash.digest("hex").slice(0, 12));
  for (const [file, name] of names) {
    names.set(file, assetName(name));
  }
  for (const [name, parts] of Object.entries(sheets)) {
    const css = parts.map((part) => readFileSync(join(root, "src", part + ".css"), "utf8")).join("");
    writeFileSync(join(assets, "css", assetName(name) + ".css"), name === "site" ? foundations() + css : css);
  }
  for (const [file, name] of names) {
    writeFileSync(join(modules, name + ".ts"), compile(file, names, optimize));
  }
  return { staticDir: relative(root, assets), modulesDir: relative(root, modules) };
}
