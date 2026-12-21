import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/invoice-payment-accounting.js", "utf8"), { window });
const paid = window.sibCalculateInvoicePaid;
const invoice = { id: "FAC-1", m: 1000 };
const entries = [
  { id: 1, t: "recette", fac: "FAC-1", m: 300 },
  { id: 2, t: "recette", fac: "FAC-1", m: 200 },
  { id: 3, t: "recette", fac: "FAC-2", m: 900 },
  { id: 4, t: "depense", fac: "FAC-1", m: 500 },
  { id: 5, t: "recette", fac: "FAC-1", m: 100, rev: 1 },
  { id: 6, t: "recette", fac: "FAC-1", m: 300, rev: 2 },
  { id: 7, t: "recette", fac: "FAC-1", m: 50 }
];
assert.equal(paid(entries, invoice), 50, "exclude reversed receipt and its reversal entry");
assert.equal(paid([], invoice), 0);
assert.equal(paid(null, invoice), 0);
assert.equal(paid(entries, null), 0);
assert.equal(paid(entries, { id: "FAC-2" }), 900);
assert.equal(paid([{ id: 8, t: "recette", fac: "FAC-1", m: "125" }], invoice), 125);
assert.equal(paid([{ id: 9, t: "recette", fac: "FAC-1", m: "invalid" }], invoice), 0);
console.log("Invoice payment accounting tests passed.");
