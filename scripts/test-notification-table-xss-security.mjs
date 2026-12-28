import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8") + Array.from({ length: 11 }, (_, i) => fs.readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");
assert.ok(html.includes('data-go="${esc(o.go)}"'));
assert.ok(html.includes('id="${esc(o.id)}"'));
assert.ok(html.includes('data-f="${esc(o.f)}"'));
assert.ok(html.includes('head+=h.map(function(x){return "<th>"+esc(x)+"</th>";}).join("");'));
console.log("SIB notification and table-header XSS checks passed.");
