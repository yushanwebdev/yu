import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToString } from "#yuweb";
import { photoViewer } from "./index.ts";

test("the photo link and accessible dialog share one escaped image source", () => {
  const html = renderToString(photoViewer("/assets/talk.webp", "A & B", "A & B on stage"));
  assert.match(html, /class="shot fallback" href="\/assets\/talk.webp"/);
  assert.equal(html.match(/alt="A &amp; B on stage"/g)?.length, 2);
  assert.match(html, /aria-label="Enlarge photo of A &amp; B"/);
  assert.match(html, /<ui-dialog-title>A &amp; B<\/ui-dialog-title>/);
  assert.match(html, /aria-label="Close photograph"/);
});
