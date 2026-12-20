import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/format-date-fr.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window });
assert.equal(window.sibFormatDateFr("2026-12-20"), "20/12/2026");
assert.equal(window.sibFormatDateFr("2027-01-04"), "04/01/2027");
assert.equal(window.sibFormatDateFr(""), "—");
assert.equal(window.sibFormatDateFr(null), "—");
assert.equal(window.sibFormatDateFr("2026-2"), "6-/2-/202");
assert.ok(index.includes('<script src="./services/format-date-fr.js"></script>'));
assert.ok(index.includes("fdt=d=>window.sibFormatDateFr(d)"));
console.log("French date display formatter compatibility tests passed.");
