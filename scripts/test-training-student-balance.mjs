import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/training-student-balance.js", "utf8"), { window });
const calculate = window.sibCalculateTrainingStudentBalance;
const student = { id: 7, fee: 1000 };
const payments = [
  { studentId: "7", amount: 250 },
  { studentId: 7, amount: "300" },
  { studentId: 8, amount: 900 },
  { studentId: 7, amount: "invalid" },
  null
];
assert.deepEqual(JSON.parse(JSON.stringify(calculate(student, payments))), { paid: 550, due: 450 });
assert.deepEqual(JSON.parse(JSON.stringify(calculate({ id: 7, fee: 400 }, payments))), { paid: 550, due: 0 });
assert.deepEqual(JSON.parse(JSON.stringify(calculate({ id: 9, fee: 500 }, payments))), { paid: 0, due: 500 });
assert.deepEqual(JSON.parse(JSON.stringify(calculate({ id: 7, fee: "invalid" }, payments))), { paid: 550, due: 0 });
assert.deepEqual(JSON.parse(JSON.stringify(calculate(student, null))), { paid: 0, due: 1000 });
console.log("Training student balance tests passed.");
