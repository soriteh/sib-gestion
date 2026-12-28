import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8") + Array.from({ length: 11 }, (_, i) => fs.readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");
assert.ok(html.includes("function sibPrintWatermark(){const logo=SIB_PRINT_LOGO_DATA"));
assert.ok(html.includes("function safeImageSrc(value)"));
assert.ok(html.includes("esc(logo)"));
console.log("SIB print watermark XSS checks passed.");
