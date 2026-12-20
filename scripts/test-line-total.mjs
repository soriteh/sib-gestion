import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/line-total.js", "utf8");
const moduleSource = readFileSync("bons-commande-livraison.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window });
assert.equal(window.sibLineTotal([{qty:2,price:1000},{qty:3,price:2500}]), 9500);
assert.equal(window.sibLineTotal([]), 0);
assert.equal(window.sibLineTotal([{qty:"2",price:"1250"}]), 2500);
assert.equal(window.sibLineTotal([{qty:-2,price:100},{qty:1,price:-50}]), -250);
assert.equal(window.sibLineTotal([{qty:"x",price:50},{qty:2,price:"x"}]), 0);
assert.ok(index.includes('<script src="./services/line-total.js"></script>'));
assert.ok(index.indexOf("line-total.js") < index.indexOf("bons-commande-livraison.js"));
assert.ok(moduleSource.includes("const total=lines=>window.sibLineTotal(lines);"));
console.log("Extracted line total calculation compatibility tests passed.");
