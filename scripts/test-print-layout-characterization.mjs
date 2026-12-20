import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

// Characterization guards for existing print output. These checks do not replace
// browser/PDF visual validation; they prevent accidental removal of key layouts.
assert.ok(html.includes("function sibPrintWatermark(){const logo=SIB_PRINT_LOGO_DATA"));
assert.ok(html.includes("function printSibDocument("));
assert.ok(html.includes("function printSibDocumentA4("));
assert.ok(html.includes("function printReceiptA4("));
assert.ok(html.includes("function printFinancialList("));
assert.ok(html.includes("@page{size:A5"), "A5 portrait print layout must remain available");
assert.ok(html.includes("@page{size:A4 landscape"), "A4 landscape print layout must remain available");
assert.ok(html.includes("grid-template-columns:148.5mm 148.5mm"), "A4 two-up receipt layout must remain available");
assert.ok(html.includes("SIB_PRINT_LOGO_DATA"), "Printed documents must retain the trusted SIB logo asset");
assert.ok(html.includes("sib-print-watermark"), "Printed documents must retain the watermark layer");
assert.ok(html.includes('img.src=SIB_PRINT_LOGO_DATA'), "Document header logos must use the trusted print logo asset");

console.log("SIB print layout characterization checks passed (static source checks only).");
