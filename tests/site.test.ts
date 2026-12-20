import { test, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { gzipSync } from "node:zlib";
import { join, relative } from "node:path";

const base = mkdtempSync(join(tmpdir(), "signal-test-"));
after(() => rmSync(base, { recursive: true, force: true }));
const routes = ["/", "/finding-font/", "/tedx-colombo-2025/"];
const origin = "https://yushanweb.dev";

function build(folder: string, url = "") {
  const out = join(base, folder);
  execFileSync(process.execPath, ["vendor/yuweb/src/cli.ts", "build", "--out", out], {
    env: { ...process.env, SITE_ORIGIN: url },
  });
  return out;
}

const site = build("preview");
const read = (root: string, path: string) => readFileSync(join(root, path, "index.html"), "utf8");
const [home, font, tedx] = routes.map(route => read(site, route));

test("writing and essays are present before any script runs", () => {
  assert.match(home, /href="finding-font\/"/);
  assert.match(home, /href="tedx-colombo-2025\/"/);
  assert.match(home, /<a class="piece" href="https:\/\/expo\.dev\/blog\/why-i-gave-expo-a-second-chance"/);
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

test("every local asset, link and fragment resolves", () => {
  for (const route of routes) {
    const page = read(site, route);
    for (const [, ref] of page.matchAll(/\s(?:src|href)="([^"]+)"/g)) {
      const dest = new URL(ref, origin + route);
      if (dest.origin !== origin) continue;
      const path = dest.pathname + (dest.pathname.endsWith("/") ? "index.html" : "");
      const file = join(site, path);
      assert.ok(existsSync(file), route + " links to missing " + ref);
      if (dest.hash) assert.ok(readFileSync(file, "utf8").includes('id="' + dest.hash.slice(1) + '"'), ref);
    }
  }
});

test("page enhancements load only where needed", () => {
  assert.match(home, /modules\/wave.js/);
  assert.doesNotMatch(home, /modules\/reader.js|controls.min.js/);
  for (const article of [font, tedx]) {
    assert.match(article, /modules\/reader.js/);
    assert.doesNotMatch(article, /modules\/wave.js|modules\/home.js/);
  }
  assert.match(font, /controls.min.js/);
  assert.doesNotMatch(tedx, /controls.min.js/);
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

const files = (root: string) => readdirSync(root, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => relative(root, join(entry.parentPath, entry.name))).sort();

test("built assets stay within the transfer budgets", t => {
  // All pages combined. Estimate compressed text and count binary files as-is.
  const limits = { html: 28, scripts: 160, styles: 24, fonts: 1120, images: 1400, total: 2800 };
  const bytes = { html: 0, scripts: 0, styles: 0, fonts: 0, images: 0, total: 0 };
  for (const file of files(site)) {
    const data = readFileSync(join(site, file));
    const size = /\.(html|js|css|svg|txt)$/.test(file) ? gzipSync(data).length : data.length;
    bytes.total += size;
    if (file.endsWith(".html")) bytes.html = Math.max(bytes.html, size);
    else if (file.endsWith(".js")) bytes.scripts += size;
    else if (file.endsWith(".css")) bytes.styles += size;
    else if (/\.woff2?$/.test(file)) bytes.fonts += size;
    else if (/\.(png|svg|jpe?g|webp|avif|gif)$/.test(file)) bytes.images += size;
  }
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const usage = bytes[key] / 1024;
    const message = `${key}: ${usage.toFixed(1)} KiB of ${limits[key]} KiB`;
    t.diagnostic(message);
    assert.ok(usage <= limits[key], message);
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
