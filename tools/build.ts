import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { parseSync } from "oxc-parser";
import { minifySync } from "oxc-minify";
import { transformSync } from "oxc-transform";

const target = "es2022";

function compile(file: string) {
  const transformed = transformSync(file, readFileSync(file, "utf8"), { target });
  if (transformed.errors.length) {
    throw new Error(file + ": " + transformed.errors.map((error) => error.message).join("\n"));
  }
  const js = file.replace(/\.ts$/, ".js");
  const minified = minifySync(js, transformed.code, {
    module: true,
    compress: { target },
  });
  if (minified.errors.length) {
    throw new Error(file + ": " + minified.errors.map((error) => error.message).join("\n"));
  }
  // Oxc can emit backticks for string literals. yuweb requires quoted
  // import() paths. Only edit parsed, substitution-free module specifiers.
  let code = minified.code;
  const parsed = parseSync(js, code);
  if (parsed.errors.length) {
    throw new Error(file + ": " + parsed.errors.map((error) => error.message).join("\n"));
  }
  for (const {
    moduleRequest: { start, end },
  } of parsed.module.dynamicImports.reverse()) {
    const specifier = code.slice(start, end);
    if (/^`[./a-zA-Z0-9_-]+\.js`$/.test(specifier)) {
      code = code.slice(0, start) + JSON.stringify(specifier.slice(1, -1)) + code.slice(end);
    }
  }
  return code;
}

// yuweb maps .js imports to .ts inputs. Preserve that layout so it still owns
// the module graph, per-page preloads, output validation and manifest hashes.
const stage = mkdtempSync(".yu-modules-");
try {
  for (const entry of readdirSync("modules", { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.(ts|css)$/.test(entry.name) || entry.name.endsWith(".d.ts")) {
      continue;
    }
    const file = join(entry.parentPath, entry.name);
    const dest = join(stage, relative("modules", file));
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, file.endsWith(".ts") ? compile(file) : readFileSync(file));
  }
  execFileSync(process.execPath, ["vendor/yuweb/src/cli.ts", "build", ...process.argv.slice(2)], {
    env: { ...process.env, YU_MODULES_DIR: stage },
    stdio: "inherit",
  });
} finally {
  rmSync(stage, { recursive: true, force: true });
}
