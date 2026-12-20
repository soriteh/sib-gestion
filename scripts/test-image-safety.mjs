import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/image-safety.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String });
const safeImageSrc = window.safeImageSrc;

assert.equal(typeof safeImageSrc, "function");
assert.equal(safeImageSrc(" https://example.com/logo.webp "), "https://example.com/logo.webp");
assert.equal(safeImageSrc("data:image/png;base64,QUJD"), "data:image/png;base64,QUJD");
assert.equal(safeImageSrc("data:image/svg+xml;base64,QUJD"), "data:image/svg+xml;base64,QUJD");
for (const value of ["http://example.com/logo.png", "javascript:alert(1)", "//example.com/logo.png", "https://example.com/a b.png", "data:text/html;base64,QUJD", ""]) {
  assert.equal(safeImageSrc(value), "", "Unsafe image source must be rejected: " + value);
}
assert.ok(index.includes('<script src="./services/image-safety.js"></script>'));
assert.ok(!index.includes("function safeImageSrc(value){"));
assert.ok(index.includes("safeImageSrc(s.logo)"));

console.log("Extracted image-safety utility compatibility tests passed.");
