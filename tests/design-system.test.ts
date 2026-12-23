import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import kit from "../src/shared/design-system/tokens.json" with { type: "json" };
import { foundations } from "../tools/brand.ts";

test("the portable palette drives both Graphite themes without exporting Racing", () => {
  const brand = structuredClone(kit);
  brand.palette.graphite.signal = "#135790";
  assert.ok(foundations(brand).includes("--yu-accent:#135790;"));
  for (const value of Object.values(brand.palette.racing)) {
    assert.ok(!foundations(brand).includes(value));
  }
  brand.themes["graphite-dark"].focus = "missing";
  assert.throws(() => foundations(brand), /Unknown Graphite colour/);
});

test("brand values are valid and the spacing scale increases", () => {
  for (const colour of Object.values(kit.palette.graphite)) {
    assert.match(colour, /^#[a-f0-9]{6}$/i);
  }
  for (const [index, value] of kit.space.entries()) {
    assert.ok(Number.isInteger(value) && value > (kit.space[index - 1] ?? 0));
  }
  assert.ok(kit.motion.tap > 0 && kit.motion.turn > kit.motion.tap);
  assert.match(kit.motion.ease, /^cubic-bezier\([\d.]+(,[\d.]+){3}\)$/);
});

const tokenFile = "src/shared/design-system/tokens.css";
const roles = readFileSync(tokenFile, "utf8");
const generated = new Set(foundations().match(/--yu-[\w-]+(?=:)/g));
const colours = new Map([[kit.palette.graphite.signal.toLowerCase(), "--accent"]]);
for (const [, name, value] of roles.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)) {
  for (const hex of value.match(/#[a-f0-9]{6}\b/gi) ?? []) {
    colours.set(hex.toLowerCase(), name);
  }
}

function sources(root: string, extension: string) {
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(extension))
    .sort()
    .map((path) => {
      const file = root + "/" + path.replaceAll("\\", "/");
      return { file, text: readFileSync(file, "utf8") };
    });
}

function withoutComments(css: string) {
  // Keep source line numbers for CI diagnostics.
  return css.replaceAll(/\/\*[\s\S]*?\*\//g, (comment) => comment.replaceAll(/[^\n]/g, " "));
}

function checkStyles(file: string, css: string, properties: ReadonlySet<string>) {
  const errors: Array<string> = [];
  const lines = withoutComments(css).split("\n");
  for (const [index, line] of lines.entries()) {
    const at = file + ":" + (index + 1);
    for (const [, name] of line.matchAll(/(--yu-[\w-]+)\s*:/g)) {
      errors.push(
        `${at} defines ${name}. Edit src/shared/design-system/tokens.json or use a local property.`,
      );
    }
    for (const [, name, end] of line.matchAll(/var\(\s*(--[\w-]+)\s*([,)])/g)) {
      if (!properties.has(name) && (end !== "," || name.startsWith("--yu-"))) {
        errors.push(`${at} uses undefined ${name}. Check ${tokenFile} or declare the local property.`);
      }
    }
    if (file !== tokenFile) {
      for (const hex of line.match(/#[a-f0-9]{6}\b/gi) ?? []) {
        const role = colours.get(hex.toLowerCase());
        if (role) {
          errors.push(`${at} uses ${hex}. Use var(${role}) from ${tokenFile}.`);
        }
      }
    }
  }
  return errors;
}

test("styles use declared properties and shared colour roles", () => {
  assert.ok(generated.has("--yu-accent"));
  const styles = sources("src", ".css");
  const properties = new Set(generated);
  // Some properties come from inline artwork or interaction state.
  for (const { text } of [...styles, ...sources("art", ".html"), ...sources("src", ".html")]) {
    for (const [, name] of withoutComments(text).matchAll(/(--[\w-]+)\s*:/g)) {
      properties.add(name);
    }
  }
  for (const { file, text } of sources("src", ".client.ts")) {
    for (const [, name] of text.matchAll(/\.setProperty\(\s*["'](--[\w-]+)["']/g)) {
      assert.ok(!generated.has(name), file + " overrides a generated token " + name);
      properties.add(name);
    }
  }
  const errors = styles.flatMap(({ file, text }) => checkStyles(file, text, properties));
  assert.equal(errors.length, 0, errors.join("\n"));
});

test("style checks catch mistakes and allow scoped artwork and optional properties", () => {
  const errors = checkStyles(
    "card.css",
    `
    .card { --yu-accent: red; color: var(--interactve-text) }
    .dot { background: ${kit.palette.graphite.signal} }
    .logo { color: var(--provider, #fff) }
    /* var(--example) */
  `,
    generated,
  );
  assert.equal(errors.length, 3);
  assert.match(errors[0], /card\.css:2 defines --yu-accent/);
  assert.match(errors[1], /undefined --interactve-text/);
  assert.match(errors[2], /Use var\(--accent\)/);
});
