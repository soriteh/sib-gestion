import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/compact-number.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Number, Math, String });

assert.equal(window.sibCompactNumber(0), "0");
assert.equal(window.sibCompactNumber(12.7), "13");
assert.equal(window.sibCompactNumber(999), "999");
assert.equal(window.sibCompactNumber(1000), "1 k");
assert.equal(window.sibCompactNumber(1499), "1 k");
assert.equal(window.sibCompactNumber(1500), "2 k");
assert.equal(window.sibCompactNumber(12500), "13 k");
assert.equal(window.sibCompactNumber(1000000), "1 M");
assert.equal(window.sibCompactNumber(1250000), "1.3 M");
assert.equal(window.sibCompactNumber(-1500), "-2 k");
assert.equal(window.sibCompactNumber(NaN), "0");
assert.equal(window.sibCompactNumber(Infinity), "0");
assert.ok(index.includes('<script src="./services/compact-number.js"></script>'));
assert.ok(index.includes("const ab=n=>window.sibCompactNumber(n);"));
console.log("Compact number formatting tests passed.");
