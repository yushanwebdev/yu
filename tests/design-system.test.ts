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

test("CSS uses generated foundations and shared colour roles", () => {
  const source = foundations();
  const roles = readFileSync("src/shared/design-system/tokens.css", "utf8");
  const colours = new Set([
    kit.palette.graphite.signal.toLowerCase(),
    ...(roles.match(/#[a-f0-9]{6}\b/gi) ?? []).map((colour) => colour.toLowerCase()),
  ]);
  const properties = new Set(source.match(/--yu-[\w-]+(?=:)/g));
  assert.ok(properties.has("--yu-accent"));
  // The circular reveal sets its geometry on the root at interaction time.
  const theme = readFileSync("src/features/navigation/theme.client.ts", "utf8");
  for (const [, name] of theme.matchAll(/setProperty\("(--yu-[\w-]+)"/g)) {
    assert.ok(!properties.has(name), "Theme animation overrides a brand token " + name);
    properties.add(name);
  }
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".css")) {
      continue;
    }
    const css = readFileSync("src/" + file, "utf8");
    if (!file.endsWith("tokens.css")) {
      for (const literal of css.match(/#[a-f0-9]{6}\b/gi) ?? []) {
        assert.ok(
          !colours.has(literal.toLowerCase()),
          file + " should reference a colour role for " + literal,
        );
      }
    }
    assert.doesNotMatch(css, /--yu-[\w-]+\s*:/, file);
    for (const [, name] of css.matchAll(/var\(\s*(--yu-[\w-]+)/g)) {
      assert.ok(properties.has(name), file + " uses an undefined token " + name);
    }
  }
});
