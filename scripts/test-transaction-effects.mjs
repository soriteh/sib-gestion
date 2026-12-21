import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/transaction-effects.js", "utf8"), { window });
const getEffects = window.sibGetTransactionEffects;
const entries = [
  { id: "r1", t: "recette", a: "Caisse", m: 1000 },
  { id: "d1", t: "depense", a: "Caisse", m: 250 },
  { id: "x1", t: "decaissement", a: "Banque", m: 100 },
  { id: "t1", t: "transfert", a: "Banque", b: "Mobile Money", m: 300 },
  { id: "rv1", rev: "r1" },
  { id: "rv2", rev: "rv1" },
  { id: "missing", rev: "absent" }
];
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[0]))), [["Caisse", 1000]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[1]))), [["Caisse", -250]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[2]))), [["Banque", -100]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[3]))), [["Banque", -300], ["Mobile Money", 300]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[4]))), [["Caisse", -1000]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[5]))), [["Caisse", 1000]]);
assert.deepEqual(JSON.parse(JSON.stringify(getEffects(entries, entries[6]))), []);
assert.deepEqual(entries[0], { id: "r1", t: "recette", a: "Caisse", m: 1000 });
console.log("Transaction effects tests passed.");
