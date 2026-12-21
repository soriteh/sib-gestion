import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/delivery-quantities.js", "utf8"), { window });
const normalize = value => String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().trim();
const calc = window.sibCreateDeliveryQuantities(normalize);
const order = { id: "o1", status: "Confirmé", lines: [{ name: "Routeur", qty: 10, price: 100 }, { name: "Câble", qty: 5, price: 20 }] };
const deliveries = [
  { id: "d1", orderId: "o1", status: "Partiellement livré", lines: [{ name: "routeur", qty: 3 }] },
  { id: "d2", orderId: "o1", status: "Livré", lines: [{ name: "CABLE", qty: 2 }] },
  { id: "d3", orderId: "o1", status: "Brouillon", lines: [{ name: "Routeur", qty: 4 }] },
  { id: "d4", orderId: "other", status: "Livré", lines: [{ name: "Routeur", qty: 8 }] }
];
assert.equal(calc.deliveredQty("o1", "Routeur", deliveries), 3);
assert.equal(calc.deliveredQty("o1", "Routeur", deliveries, "d1"), 0);
assert.deepEqual(JSON.parse(JSON.stringify(calc.remainingLines(order, deliveries))), [
  { name: "Routeur", qty: 7, price: 100 }, { name: "Câble", qty: 3, price: 20 }
]);
assert.deepEqual(JSON.parse(JSON.stringify(calc.orderProgress(order, deliveries))), {
  total: 15, delivered: 5, remaining: 10, status: "Partiellement livré"
});
assert.equal(calc.orderProgress({ ...order, status: "Annulé" }, deliveries).status, "Annulé");
assert.equal(calc.orderProgress({ id: "empty", lines: [] }, []).status, "Brouillon");
console.log("Delivery quantity calculations tests passed.");
