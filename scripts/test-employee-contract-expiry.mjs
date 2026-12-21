import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/employee-contract-expiry.js", "utf8"), { window, Array });
const count = window.sibCountExpiringEmployeeContracts;

assert.equal(count([
  { id: "1", fin: "2027-01-04" },
  { id: "2", fin: "2027-02-03" },
  { id: "3", fin: "2027-02-04" },
  { id: "4", fin: "" },
  { id: "5" }
], "2027-01-04", "2027-02-03"), 2);
assert.equal(count([{ fin: "2027-01-03" }, { fin: "2027-02-04" }], "2027-01-04", "2027-02-03"), 0);
assert.equal(count([], "2027-01-04", "2027-02-03"), 0);
assert.equal(count(null, "2027-01-04", "2027-02-03"), 0);
assert.equal(count([{ fin: "2027-01-10" }], "", "2027-02-03"), 0);
console.log("Employee contract expiry tests passed.");
