import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/transaction-reversal.js", "utf8"), { window });
const isReversed = window.sibIsTransactionReversed;
const entries = [
  { id: 10, t: "recette", m: 500 },
  { id: 11, t: "depense", m: 100, rev: 10 },
  { id: 12, t: "recette", m: 250 },
  { id: 13, t: "recette", m: 75, rev: "12" }
];

assert.equal(isReversed(entries, entries[0]), true, "a matching reversal marks the original entry as reversed");
assert.equal(isReversed(entries, entries[2]), true, "preserve historical loose equality for string/number IDs");
assert.equal(isReversed(entries, entries[1]), false, "a reversal entry is not itself reversed without a correcting entry");
assert.equal(isReversed(entries, { id: 999 }), false, "unreferenced entry remains active");
assert.equal(isReversed([], { id: 10 }), false, "empty journal has no reversal");
console.log("Transaction reversal lookup tests passed.");
