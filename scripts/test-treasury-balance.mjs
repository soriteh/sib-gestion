import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/treasury-balance.js", "utf8"), { window });
const calculate = window.sibCalculateTreasuryBalances;
const entries = [
  { t: "recette", a: "Caisse", m: 1000 },
  { t: "depense", a: "Caisse", m: 250 },
  { t: "recette", a: "Banque", m: 500 },
  { t: "transfert", a: "Banque", b: "Mobile Money", m: 200 }
];
const effects = entry => entry.t === "recette" ? [[entry.a, entry.m]] :
  entry.t === "depense" ? [[entry.a, -entry.m]] :
  [[entry.a, -entry.m], [entry.b, entry.m]];
const balances = calculate(entries, effects);
assert.deepEqual(JSON.parse(JSON.stringify(balances)), {
  Caisse: 750, Banque: 300, "Mobile Money": 200
});
assert.deepEqual(JSON.parse(JSON.stringify(calculate(null, effects))), {
  Caisse: 0, Banque: 0, "Mobile Money": 0
});
assert.deepEqual(JSON.parse(JSON.stringify(calculate(entries, null))), {
  Caisse: 0, Banque: 0, "Mobile Money": 0
});
console.log("Treasury balance tests passed.");
