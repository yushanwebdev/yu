import { test, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const base = mkdtempSync(join(tmpdir(), "yu-test-"));
after(() => rmSync(base, { recursive: true, force: true }));
const routes = ["/", "/finding-font/", "/tedx-colombo-2025/", "/design/"];
const origin = "https://yushanweb.dev";

function build(folder: string, url = "") {
  const out = join(base, folder);
  execFileSync(process.execPath, ["tools/build.ts", "--out", out], {
    env: { ...process.env, SITE_ORIGIN: url },
  });
  return out;
}

const site = build("preview");
const read = (root: string, path: string) => readFileSync(join(root, path, "index.html"), "utf8");
const [home, font, tedx] = routes.map((route) => read(site, route));

test("writing and essays are present before any script runs", () => {
  assert.match(home, /href="finding-font\/"/);
  assert.match(home, /href="tedx-colombo-2025\/"/);
  assert.match(home, /<a class="piece" href="https:\/\/expo\.dev\/blog\/why-i-gave-expo-a-second-chance"/);
  assert.deepEqual(
    [...home.matchAll(/data-item="([^"]+)" data-type="writing"/g)].map((m) => m[1]),
    ["font", "colombo", "expo"],
  );
  assert.match(home, /src="assets\/yu-expo\.webp"/);
  assert.doesNotMatch(home, /<ui-dialog\b/);
  assert.match(font, /class="type-comparison"/);
  assert.match(font, /href="\.\.\/tedx-colombo-2025\/"/);
  assert.equal(tedx.match(/class="shot fallback"/g)?.length, 7);
  assert.match(tedx, /href="\.\.\/finding-font\/"/);
  for (const page of [home, font, tedx]) {
    assert.equal(page.match(/<h1\b/g)?.length, 1);
    assert.match(page, /class="cover"/);
    assert.doesNotMatch(page, /data:image\/webp/);
  }
});

test("the first article paint includes the complete inline cover", () => {
  assert.doesNotMatch(home, /<link rel="expect"/);
  for (const article of [font, tedx]) {
    assert.match(article, /<link rel="expect" href="#headline" blocking="render">/);
    const cover = article.indexOf('class="front ');
    assert.ok(cover > 0 && article.indexOf('id="headline"') > cover);
  }
});

test("the design system is indexable and has a home button without a site footer link", () => {
  const guide = read(site, "/design/");
  assert.doesNotMatch(guide, /noindex|data-reading/);
  assert.match(guide, /class="yu-back" href="\.\.\/" aria-label="Back to home"/);
  assert.match(guide, /css\/design-[a-f0-9]{12}\.css/);
  assert.match(guide, /modules\/design-[a-f0-9]{12}\.js/);
  for (const page of [home, font, tedx]) {
    assert.doesNotMatch(page, /design(?:-[a-f0-9]{12})?\.(css|js)|tokens\.json|noindex/);
    assert.doesNotMatch(page, /href="(?:\.\.\/)?design\/"/);
  }
});

test("the certification viewer and its entry points share one cache revision", () => {
  const revision = home.match(/css\/home-([a-f0-9]{12})\.css/)?.[1];
  assert.ok(revision);
  const script = (name: string) => name + "-" + revision + ".js";
  const moduleSource = (name: string) => readFileSync(join(site, "assets/modules", script(name)), "utf8");
  for (const [route, entry] of [
    ["/", "home"],
    ["/design/", "design"],
  ]) {
    const page = read(site, route);
    assert.ok(page.includes("css/home-" + revision + ".css"));
    for (const name of [entry, "certifications", "previews"]) {
      assert.ok(page.includes("assets/modules/" + script(name)), name);
    }
    assert.ok(moduleSource(entry).includes("./" + script("certifications")));
    assert.equal(page.match(/class="cert-row"/g)?.length, 15);
    assert.doesNotMatch(page, /webflow/i);
  }
  assert.ok(moduleSource("certifications").includes("./" + script("previews")));
});

test("every local asset, link and fragment resolves", () => {
  for (const route of routes) {
    const page = read(site, route);
    for (const [, ref] of page.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      const dest = new URL(ref, origin + route);
      if (dest.origin !== origin) {
        continue;
      }
      const path = dest.pathname + (dest.pathname.endsWith("/") ? "index.html" : "");
      const file = join(site, path);
      assert.ok(existsSync(file), route + " links to missing " + ref);
      if (dest.hash) {
        assert.ok(readFileSync(file, "utf8").includes('id="' + dest.hash.slice(1) + '"'), ref);
      }
    }
  }
});

test("page enhancements load only where needed", () => {
  assert.match(home, /modules\/wave.js/);
  assert.doesNotMatch(home, /modules\/reader.js|controls.min.js/);
  for (const article of [font, tedx]) {
    assert.match(article, /modules\/reader.js/);
    assert.doesNotMatch(article, /modules\/wave.js|modules\/home(?:-[a-f0-9]{12})?\.js/);
  }
  assert.match(home, /modules\/wave-raster.js/);
  assert.match(home, /data:font\/woff2;base64,/);
  assert.match(home, /font-family:"Chakra Intro";font-weight:600/);
  for (const article of [font, tedx]) {
    assert.doesNotMatch(article, /home(?:-[a-f0-9]{12})?\.css|Recursive Intro|Chakra Intro/);
  }
  for (const page of [home, font]) {
    assert.match(page, /vendor\/sdk.min.js/);
    assert.doesNotMatch(page, /dialog-sdk.min.js|class="front skyline"/);
  }
  assert.match(tedx, /vendor\/dialog-sdk.min.js/);
  assert.match(tedx, /class="front skyline" role="img" aria-label="[^"]+"/);
  assert.ok(tedx.includes(readFileSync("static/assets/city.svg", "utf8").trim()));
  assert.doesNotMatch(tedx, /stage(?:-mobile)?\.(?:avif|webp)|src="[^"]*city\.svg"/);
  assert.match(font, /controls.min.js/);
  assert.doesNotMatch(tedx, /controls.min.js/);
});

test("the reader loads the type specimen and photo viewer on demand", () => {
  const modules = join(site, "assets/modules");
  const reader = readFileSync(join(modules, "reader.js"), "utf8");
  assert.match(reader, /import\(["']\.\/specimen\.js["']\)/);
  assert.ok(existsSync(join(modules, "specimen.js")));
  assert.match(reader, /import\(["']\.\/photo-viewer\.js["']\)/);
  assert.ok(existsSync(join(modules, "photo-viewer.js")));
  for (const page of [home, font, tedx]) {
    assert.doesNotMatch(page, /modules\/(?:specimen|photo-viewer)\.js/);
  }
});

test("canonical URLs and sitemap require a configured origin", () => {
  assert.ok(!existsSync(join(site, "sitemap.xml")));
  assert.doesNotMatch(home, /rel="canonical"/);
  const production = build("production", origin);
  const xml = readFileSync(join(production, "sitemap.xml"), "utf8");
  assert.equal(xml.match(/<loc>/g)?.length, routes.length);
  for (const route of routes) {
    assert.ok(xml.includes("<loc>" + origin + route + "</loc>"));
    assert.ok(read(production, route).includes('rel="canonical" href="' + origin + route + '"'));
  }
});

const files = (root: string) =>
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)))
    .sort();

test("every generated page includes the shared YU navigation, theme and styles", () => {
  for (const path of files(site).filter((file) => file.endsWith(".html"))) {
    const page = readFileSync(join(site, path), "utf8");
    const hint = path + " should use layout() from src/layouts/base.ts";
    const headers = page.match(/<header class="yu-nav">[\s\S]*?<\/header>/g) ?? [];
    assert.equal(headers.length, 1, hint);
    assert.match(headers[0], /<ui-toggle\b[^>]*>\s*<button\b[^>]*class="yu-orb"/, hint);
    assert.match(page, /href="[^"]*css\/site\.css"/, hint);
    assert.match(page, /href="[^"]*css\/floating-yu\.css"/, hint);
    assert.match(page, /src="[^"]*modules\/theme\.js"/, hint);
  }
});

test("two clean builds emit the same files and bytes", () => {
  const rebuilt = build("repeat");
  const expected = files(site);
  assert.deepEqual(files(rebuilt), expected);
  for (const file of expected) {
    const first = readFileSync(join(site, file));
    const second = readFileSync(join(rebuilt, file));
    assert.ok(first.equals(second), `Non-reproducible file: ${file}`);
  }
});
