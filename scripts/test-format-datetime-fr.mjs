import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/format-datetime-fr.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Date });
assert.equal(window.sibFormatDateTimeFr("2026-12-20T14:35:00Z"), new Date("2026-12-20T14:35:00Z").toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }));
assert.equal(window.sibFormatDateTimeFr(""), "—");
assert.equal(window.sibFormatDateTimeFr(null), "—");
assert.ok(index.includes('<script src="./services/format-datetime-fr.js"></script>'));
assert.ok(index.includes("fmt=v=>window.sibFormatDateTimeFr(v)"));
console.log("French date/time formatter compatibility tests passed.");
