import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("services/iso-today.js", "utf8");
const index = readFileSync("index.html", "utf8");
const docs = readFileSync("documents-administratifs.js", "utf8");
const fixed = new Date("2026-12-20T23:59:59.000Z");
const window = {};
vm.runInNewContext(source, { window, Date: class extends Date { constructor() { super(fixed.getTime()); } } });
assert.equal(window.sibIsoToday(), "2026-12-20");
assert.ok(index.includes('<script src="./services/iso-today.js"></script>'));
assert.ok(index.indexOf("iso-today.js") < index.indexOf("documents-administratifs.js"));
assert.ok(docs.includes("const today=()=>window.sibIsoToday();"));
assert.doesNotMatch(docs, /const today=\(\)=>new Date\(\)\.toISOString\(\)\.slice\(0,10\);/);
console.log("Extracted ISO date helper compatibility tests passed.");
