import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/leave-request-validation.js", "utf8"), { window, Array, Number });
const validate = window.sibValidateLeaveRequest;
const workingDays = (start, end, includeSaturday) => start === "2026-12-12" && end === "2026-12-13" ? (includeSaturday ? 2 : 1) : 3;
const requests = [
  { emp: "e1", st: "En attente", d1: "2026-12-10", d2: "2026-12-12" },
  { emp: "e1", st: "Refusé", d1: "2026-12-15", d2: "2026-12-17" }
];
const base = { employeeId: "e1", startDate: "2026-12-20", endDate: "2026-12-22", type: "Congé annuel", requests, availableBalance: 5, workingDays };
assert.equal(validate({ ...base, startDate: "", endDate: "2026-12-22" }).status, "incomplete");
assert.equal(validate({ ...base, startDate: "2026-12-23", endDate: "2026-12-22" }).status, "invalid-date");
assert.equal(validate({ ...base, startDate: "2026-12-11", endDate: "2026-12-14" }).status, "overlap");
assert.equal(validate({ ...base, startDate: "2026-12-15", endDate: "2026-12-17" }).status, "valid");
assert.equal(validate({ ...base, startDate: "2026-12-12", endDate: "2026-12-13", includeSaturday: false, requests: [], workingDays: () => 0 }).status, "no-working-days");
assert.equal(validate({ ...base, availableBalance: 2 }).status, "insufficient-balance");
assert.equal(validate({ ...base, type: "Congé exceptionnel", availableBalance: 0 }).status, "valid");
assert.equal(validate({ ...base, employeeId: null }).status, "incomplete");
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/leave-request-validation.js"></script>'));
assert.ok(index.includes("window.sibValidateLeaveRequest({employeeId:e.id"));
console.log("Leave request validation service tests passed.");
