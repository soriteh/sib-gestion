import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/payroll-calculation.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Math });

assert.deepEqual(
  JSON.parse(JSON.stringify(window.sibCalculatePayroll(
    { base: 1000000, pri: 100000, abs: 50000, imp: 10000, av: 20000, aut: 5000 },
    { cs: 5, cp: 18 }
  ))),
  { brut: 1050000, cs: 52500, cp: 189000, ret: 87500, net: 962500, cout: 1239000 }
);
assert.deepEqual(
  JSON.parse(JSON.stringify(window.sibCalculatePayroll({ base: 500000 }, { cs: 0, cp: 0 }))),
  { brut: 500000, cs: 0, cp: 0, ret: 0, net: 500000, cout: 500000 }
);
assert.equal(window.sibCalculatePayroll({ base: 100000, abs: 150000 }, {}).brut, 0);
assert.equal(window.sibCalculatePayroll({}, {}).net, 0);
assert.equal(window.sibCalculatePayroll({ base: "invalid" }, {}).brut, 0);
assert.ok(index.includes('<script src="./services/payroll-calculation.js"></script>'));
assert.ok(index.includes("function bcalc(b){return window.sibCalculatePayroll(b,S.set.rh||{})}"));
console.log("Payroll calculation service tests passed.");
