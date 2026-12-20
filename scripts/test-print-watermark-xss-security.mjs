import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const imageSafety = fs.readFileSync(new URL("../services/image-safety.js", import.meta.url), "utf8");
assert.ok(html.includes("function sibPrintWatermark(){const logo=SIB_PRINT_LOGO_DATA"), "Print watermark must use the trusted application logo asset");
assert.ok(imageSafety.includes("root.safeImageSrc = function safeImageSrc(value)"), "Print image URL validation must use the shared safe image helper");
assert.ok(html.includes("esc(logo)"));
console.log("SIB print watermark XSS checks passed.");
