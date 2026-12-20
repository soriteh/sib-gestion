import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/hr-date-calculations.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Date, Math });

const dateKey = (date) => [
  date.getFullYear(),
  String(date.getMonth() + 1).padStart(2, "0"),
  String(date.getDate()).padStart(2, "0")
].join("-");

assert.equal(window.sibWorkingDays("2026-12-21", "2026-12-25", false, dateKey), 5);
assert.equal(window.sibWorkingDays("2026-12-19", "2026-12-21", false, dateKey), 1);
assert.equal(window.sibWorkingDays("2026-12-19", "2026-12-21", true, dateKey), 2);
assert.equal(window.sibWorkingDays("2026-12-21", "2026-12-20", false, dateKey), 0);
assert.equal(window.sibWorkingDays("", "2026-12-25", false, dateKey), 0);
assert.equal(window.sibMonthsBetween("2026-01-15", new Date("2026-02-14T12:00:00")), 0);
assert.equal(window.sibMonthsBetween("2026-01-15", new Date("2026-02-15T12:00:00")), 1);
assert.equal(window.sibMonthsBetween("2026-01-31", new Date("2026-03-30T12:00:00")), 1);
assert.equal(window.sibMonthsBetween("2026-06-15", new Date("2026-03-15T12:00:00")), 0);
assert.ok(index.includes('<script src="./services/hr-date-calculations.js"></script>'));
assert.ok(index.includes("return window.sibWorkingDays(start, end, includeSaturday, L)") === false);
assert.ok(index.includes("return window.sibWorkingDays(a,b,sat,L)"));
assert.ok(index.includes("window.sibMonthsBetween(a,y)"));
console.log("HR date calculation service tests passed.");
