import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/absence-deduction.js", "utf8"), { window, Math, Object });
const calculate = window.sibCalculateAbsenceDeduction;
const attendance = {
  "2026-12-01": { e1: { s: "Absent" }, e2: { s: "Absent" } },
  "2026-12-02": { e1: { s: "Présent" } },
  "2026-12-03": { e1: { s: "Absent" } },
  "2026-11-30": { e1: { s: "Absent" } },
  "2027-01-01": { e1: { s: "Absent" } }
};
assert.equal(calculate(attendance, "e1", "2026-12-01", "2026-12-31", 3000000, 20), 300000);
assert.equal(calculate(attendance, "e2", "2026-12-01", "2026-12-31", 3000000, 20), 150000);
assert.equal(calculate(attendance, "e1", "2026-12-01", "2026-12-31", 3000000, 0), 6000000); // Le diviseur historique retombe à 1 si aucun jour ouvré.
assert.equal(calculate(null, "e1", "2026-12-01", "2026-12-31", 3000000, 20), 0);
assert.equal(calculate(attendance, "e3", "2026-12-01", "2026-12-31", 3000000, 20), 0);
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/absence-deduction.js"></script>'));
assert.ok(index.includes("window.sibCalculateAbsenceDeduction(S.pt,e.id,ms,me,base,wdm)"));
console.log("Payroll absence deduction tests passed.");
