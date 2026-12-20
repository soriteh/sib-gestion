import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/table-number-column.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String });
const hasNumberColumn = window.sibHasNumberColumn;

assert.equal(typeof hasNumberColumn, "function");
for (const label of ["N°", "Nº", "No", "NO.", "Numero", "Numéro", "#", "N", " n "]) {
  assert.equal(hasNumberColumn([label, "Libellé"]), true, label);
}
assert.equal(hasNumberColumn([]), false);
assert.equal(hasNumberColumn(null), false);
assert.equal(hasNumberColumn(["Date"]), false);
assert.equal(hasNumberColumn(["Quantité", "N°"]), false);
assert.ok(index.includes('<script src="./services/table-number-column.js"></script>'));
assert.ok(index.includes("return window.sibHasNumberColumn(headers);"));
console.log("Table number-column detector tests passed.");
