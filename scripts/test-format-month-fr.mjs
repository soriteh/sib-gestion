import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/format-month-fr.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window });
assert.equal(window.sibFormatMonthFr("2026-12"), new Date("2026-12-01T12:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
assert.equal(window.sibFormatMonthFr("2027-01"), new Date("2027-01-01T12:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
assert.equal(window.sibFormatMonthFr("2026-02"), new Date("2026-02-01T12:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
assert.ok(index.includes('<script src="./services/format-month-fr.js"></script>'));
assert.ok(index.includes("mois=m=>window.sibFormatMonthFr(m)"));
console.log("French month formatter compatibility tests passed.");
