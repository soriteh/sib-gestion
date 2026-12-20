import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/employee-approved-leave.js", "utf8"), { window, Array });
const requests = [
  { emp: "e1", st: "Approuvé", d1: "2026-12-10", d2: "2026-12-12" },
  { emp: "e1", st: "En attente", d1: "2026-12-13", d2: "2026-12-15" },
  { emp: "e2", st: "Approuvé", d1: "2026-12-10", d2: "2026-12-20" },
  { emp: "e1", st: "Refusé", d1: "2026-12-10", d2: "2026-12-20" }
];
const isOnLeave = window.sibIsEmployeeOnApprovedLeave;
assert.equal(isOnLeave(requests, "e1", "2026-12-10"), true);
assert.equal(isOnLeave(requests, "e1", "2026-12-12"), true);
assert.equal(isOnLeave(requests, "e1", "2026-12-13"), false);
assert.equal(isOnLeave(requests, "e1", "2026-12-11"), true);
assert.equal(isOnLeave(requests, "e2", "2026-12-15"), true);
assert.equal(isOnLeave(requests, "e3", "2026-12-15"), false);
assert.equal(isOnLeave(requests, "e1", ""), false);
assert.equal(isOnLeave(null, "e1", "2026-12-15"), false);
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/employee-approved-leave.js"></script>'));
assert.ok(index.includes('inLv=(e,d)=>window.sibIsEmployeeOnApprovedLeave(S.cg,e.id,d)'));
console.log("Employee approved leave service tests passed.");
