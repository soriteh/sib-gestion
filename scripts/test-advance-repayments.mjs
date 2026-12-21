import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/advance-repayments.js", "utf8"), { window, Array, String, Math });
const calculate = window.sibCalculateAdvanceRepayments;
const advances = [
  { id: "a1", emp: "e1", amount: 1000, repaid: 200, monthly: 300, status: "En cours" },
  { id: "a2", emp: "e1", amount: 500, repaid: 450, monthly: 200, status: "En cours" },
  { id: "a3", emp: "e1", amount: 700, repaid: 0, monthly: 100, status: "Suspendue" },
  { id: "a4", emp: "e1", amount: 300, repaid: 300, monthly: 100, status: "En cours" },
  { id: "a5", emp: "e2", amount: 900, repaid: 0, monthly: 200, status: "En cours" }
];
assert.deepEqual(JSON.parse(JSON.stringify(calculate(advances, "e1"))), [
  { id: "a1", amount: 300 }, { id: "a2", amount: 50 }
]);
assert.deepEqual(JSON.parse(JSON.stringify(calculate(null, "e1"))), []);
assert.deepEqual(JSON.parse(JSON.stringify(calculate(advances, "e3"))), []);
const index = readFileSync("index.html", "utf8");
assert.ok(index.includes('<script src="./services/advance-repayments.js"></script>'));
assert.ok(index.includes("window.sibCalculateAdvanceRepayments(S.avances||[],e.id)"));
console.log("Salary advance repayment calculation tests passed.");
