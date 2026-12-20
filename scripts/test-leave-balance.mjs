import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("services/leave-balance.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(source, { window, Math, Number, Array });

const monthsBetween = (start, end) => {
  const a = new Date(start + "T12:00:00");
  let months = (end.getFullYear() - a.getFullYear()) * 12 + end.getMonth() - a.getMonth();
  if (end.getDate() < a.getDate()) months--;
  return Math.max(0, months);
};
const employee = { id: "emp-1", emb: "2026-01-15" };
const leaves = [
  { emp: "emp-1", type: "Congé annuel", st: "Approuvé", j: 4 },
  { emp: "emp-1", type: "Congé annuel", st: "En attente", j: 2 },
  { emp: "emp-1", type: "Maladie", st: "Approuvé", j: 3 },
  { emp: "emp-2", type: "Congé annuel", st: "Approuvé", j: 9 },
  { emp: "emp-1", type: "Congé annuel", st: "Approuvé", j: "1.5" }
];
const result = window.sibCalculateLeaveBalance(employee, leaves, 2.5, new Date("2026-04-15T12:00:00"), monthsBetween);
assert.deepEqual(JSON.parse(JSON.stringify(result)), { accrued: 7.5, taken: 5.5, balance: 2 });
assert.deepEqual(JSON.parse(JSON.stringify(window.sibCalculateLeaveBalance(employee, [], 0, new Date("2026-04-15T12:00:00"), monthsBetween))), { accrued: 0, taken: 0, balance: 0 });
assert.deepEqual(JSON.parse(JSON.stringify(window.sibCalculateLeaveBalance({ id: "x" }, leaves, 2, new Date("2026-04-15T12:00:00"), monthsBetween))), { accrued: 0, taken: 0, balance: 0 });
assert.equal(window.sibCalculateLeaveBalance(employee, leaves, 2.55, new Date("2026-04-15T12:00:00"), monthsBetween).accrued, 7.7);
assert.ok(index.includes('<script src="./services/leave-balance.js"></script>'));
assert.ok(index.includes('const acq=e=>window.sibCalculateLeaveBalance(e,S.cg,(S.set.rh||{}).cgm,new Date(),monthsBetween).accrued'));
assert.ok(index.includes('const taken=e=>window.sibCalculateLeaveBalance(e,S.cg,(S.set.rh||{}).cgm,new Date(),monthsBetween).taken'));
assert.ok(index.includes('const solde=e=>window.sibCalculateLeaveBalance(e,S.cg,(S.set.rh||{}).cgm,new Date(),monthsBetween).balance'));
console.log("Leave balance service tests passed.");
