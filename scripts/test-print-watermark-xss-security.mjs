import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.ok(html.includes("function sibPrintWatermark(){const logo=SIB_PRINT_LOGO_DATA"), "Print watermark must use the trusted application logo asset");
assert.ok(html.includes("function safeImageSrc(value)"));
assert.ok(html.includes("esc(logo)"));
console.log("SIB print watermark XSS checks passed.");
