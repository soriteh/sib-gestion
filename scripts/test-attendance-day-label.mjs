import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/attendance-day-label.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Date });
const value = "2026-12-20";
assert.equal(
  window.sibAttendanceDayLabel(value),
  new Date(value + "T12:00:00").toLocaleDateString("fr-FR", {
    weekday: "short", day: "2-digit", month: "2-digit", year: "numeric"
  })
);
assert.ok(index.includes('<script src="./services/attendance-day-label.js"></script>'));
assert.ok(index.includes("dayLabel=d=>window.sibAttendanceDayLabel(d)"));
console.log("Attendance day label compatibility tests passed.");
