import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

// The print watermark now uses a fixed same-origin asset URL rather than
// reading an arbitrary logo value from mutable application state.
assert.ok(
  html.includes('function sibPrintWatermark(){const logo=SIB_PRINT_LOGO_DATA;return \'<div class="sib-print-watermark" aria-hidden="true"><img src="\'+esc(logo)+\'" alt=""></div>\'}'),
  "print watermark must HTML-escape the trusted same-origin logo URL"
);
assert.ok(
  html.includes('const SIB_PRINT_LOGO_DATA=new URL("/assets/sib-logo-print.webp",window.location.origin).href;'),
  "print watermark logo must be resolved from the application origin"
);
assert.ok(html.includes("function esc("), "HTML escaping helper must exist");

console.log("SIB print watermark XSS checks passed.");
