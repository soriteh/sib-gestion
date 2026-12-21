import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/low-stock-items.js", "utf8"), { window });
const getLowStock = window.sibGetLowStockItems;
const items = [
  { id: "empty", q: 0, s: 0 },
  { id: "low", q: 2, s: 5 },
  { id: "at-threshold", q: 5, s: 5 },
  { id: "healthy", q: 6, s: 5 },
  { id: "coercion", q: "3", s: "4" },
  null
];
assert.deepEqual(getLowStock(items).map(x => x.id), ["empty", "low", "at-threshold", "coercion"]);
assert.equal(getLowStock([]).length, 0);
assert.equal(getLowStock(null).length, 0);
assert.equal(items.length, 6);
console.log("Low stock item selection tests passed.");
