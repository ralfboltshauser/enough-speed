import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, css, js, manifest, sw] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("styles.css", "utf8"),
  readFile("app.js", "utf8"),
  readFile("manifest.webmanifest", "utf8"),
  readFile("sw.js", "utf8"),
]);

assert.match(html, /<main id="main"/);
assert.match(html, /aria-live="polite"/);
assert.match(css, /prefers-reduced-motion: reduce/);
assert.doesNotMatch(css, /transition:\s*all/);
assert.match(js, /speed\.cloudflare\.com\/__down/);
assert.match(js, /Promise\.all/);
assert.doesNotThrow(() => JSON.parse(manifest));
assert.match(sw, /caches\.open/);

console.log("Static, accessibility, motion, manifest, and service-worker checks passed.");
