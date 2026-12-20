import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/attendance-monthly-summary.js", "utf8"), { window, Array, Number });
const attendance = {
  "2026-12-01": { e1: { s: "Présent" }, e2: { s: "Absent" } },
  "2026-12-02": { e1: { s: "Retard" } },
  "2026-12-03": { e1: { s: "Présent" } },
  "2026-11-30": { e1: { s: "Présent" } },
  "2027-01-01": { e1: { s: "Présent" } }
};
const count = window.sibCountAttendanceStatus;
assert.equal(count(attendance, "e1", "Présent", "2026-12-01", "2026-12-31"), 2);
assert.equal(count(attendance, "e1", "Retard", "2026-12-01", "2026-12-31"), 1);
assert.equal(count(attendance, "e2", "Absent", "2026-12-01", "2026-12-31"), 1);
assert.equal(count(attendance, "e1", "Absent", "2026-12-01", "2026-12-31"), 0);
assert.equal(count(null, "e1", "Présent", "2026-12-01", "2026-12-31"), 0);

const workingDays = (start, end, includeSaturday) => {
  let total = 0;
  for (let d = new Date(start + "T12:00:00"); d <= new Date(end + "T12:00:00"); d.setDate(d.getDate() + 1)) {
    const day = d.getDay();
    if (day !== 0 && (includeSaturday || day !== 6)) total++;
  }
  return total;
};
const leaves = [
  { emp: "e1", st: "Approuvé", d1: "2026-11-28", d2: "2026-12-02" },
  { emp: "e1", st: "En attente", d1: "2026-12-03", d2: "2026-12-04" },
  { emp: "e1", st: "Refusé", d1: "2026-12-05", d2: "2026-12-06" },
  { emp: "e2", st: "Approuvé", d1: "2026-12-01", d2: "2026-12-03" },
  { emp: "e1", st: "Approuvé", d1: "2027-01-01", d2: "2027-01-03" }
];
const leaveDays = window.sibCountApprovedLeaveDays;
assert.equal(leaveDays(leaves, "e1", "2026-12-01", "2026-12-31", workingDays, false), 2);
assert.equal(leaveDays(leaves, "e2", "2026-12-01", "2026-12-31", workingDays, false), 3);
assert.equal(leaveDays(leaves, "e1", "2026-12-01", "2026-12-31", workingDays, true), 2);
assert.equal(leaveDays(leaves, "e1", "2026-12-01", "2026-12-31", null, false), 0);
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/attendance-monthly-summary.js"></script>'));
assert.ok(index.includes("window.sibCountAttendanceStatus(S.pt,e.id,s,ms,me)"));
assert.ok(index.includes("window.sibCountApprovedLeaveDays(S.cg,e.id,ms,me,wd,SAT())"));
console.log("Monthly attendance summary service tests passed.");
