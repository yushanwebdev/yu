import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";

const site = "dist";

test("built assets stay within the transfer budgets", (t) => {
  // All pages combined. Estimate compressed text and count binary files as-is.
  const limits = { html: 28, scripts: 160, styles: 24, fonts: 1120, images: 1400, total: 2800 };
  const bytes: Record<string, number> = { html: 0, scripts: 0, styles: 0, fonts: 0, images: 0, total: 0 };
  assert.ok(existsSync(join(site, "index.html")), "Build the site before measuring assets");
  for (const entry of readdirSync(site, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) {
      continue;
    }
    const file = join(entry.parentPath, entry.name);
    const data = readFileSync(file);
    const size = /\.(html|js|css|svg|txt)$/.test(file) ? gzipSync(data).length : data.length;
    bytes.total += size;
    if (file.endsWith(".html")) {
      bytes.html = Math.max(bytes.html, size);
    } else if (file.endsWith(".js")) {
      bytes.scripts += size;
    } else if (file.endsWith(".css")) {
      bytes.styles += size;
    } else if (/\.woff2?$/.test(file)) {
      bytes.fonts += size;
    } else if (/\.(png|svg|jpe?g|webp|avif|gif)$/.test(file)) {
      bytes.images += size;
    }
  }
  for (const [key, limit] of Object.entries(limits)) {
    const usage = bytes[key] / 1024;
    const message = `${key}: ${usage.toFixed(1)} KiB of ${limit} KiB`;
    t.diagnostic(message);
    assert.ok(usage <= limit, message);
  }
});
