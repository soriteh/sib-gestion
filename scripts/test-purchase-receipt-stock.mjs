const assert = require("node:assert/strict");
const apply = require("../services/purchase-receipt-stock.js");
const existing = { n: "Routeur MikroTik", q: 4, s: 2 };
const stock = [existing];
const result = apply(stock, [
  { name: "routeur mikrotik", qty: 3 },
  { name: "Switch PoE", qty: 5 },
  { name: "SWITCH POE", qty: 2 }
]);
assert.equal(result, stock, "la collection d'origine est conservée");
assert.equal(stock[0], existing, "l'objet stock existant conserve son identité");
assert.equal(existing.q, 7, "la quantité existante est incrémentée");
assert.equal(existing.s, 2, "les autres champs restent inchangés");
assert.equal(stock.length, 2, "un seul nouvel article est créé");
assert.deepEqual(stock[1], { n: "Switch PoE", q: 7, s: 0 });
assert.throws(() => apply({}, []), TypeError);
assert.throws(() => apply([], null), TypeError);
console.log("purchase-receipt-stock: OK");
