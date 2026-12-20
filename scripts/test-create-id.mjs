import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/create-id.js", "utf8");
const index = readFileSync("index.html", "utf8");
const purchases = readFileSync("achats-fournisseurs.js", "utf8");
const contracts = readFileSync("gestion-contrats.js", "utf8");
const orders = readFileSync("bons-commande-livraison.js", "utf8");
const window = {};
class FixedDate extends Date { static now() { return 1766275200000; } }
const fixedMath = Object.create(Math);
fixedMath.random = () => 0.123456789;
vm.runInNewContext(service, { window, Date: FixedDate, Math: fixedMath });

assert.equal(window.sibCreateId("sup"), "sup_1766275200000_4fzzzx");
assert.equal(window.sibCreateId("ctr"), "ctr_1766275200000_4fzzzx");
assert.equal(window.sibCreateId(""), "_1766275200000_4fzzzx");
assert.equal(window.sibCreateId("bc", 5), "bc_1766275200000_4fzzz");
assert.ok(index.includes('<script src="./services/create-id.js"></script>'));
assert.ok(index.indexOf("create-id.js") < index.indexOf("bons-commande-livraison.js"));
assert.ok(index.indexOf("create-id.js") < index.indexOf("achats-fournisseurs.js"));
assert.ok(index.indexOf("create-id.js") < index.indexOf("gestion-contrats.js"));
assert.ok(purchases.includes('var uid = function (p) { return window.sibCreateId(p); };'));
assert.ok(contracts.includes('var uid = function () { return window.sibCreateId("ctr"); };'));
assert.ok(orders.includes("const uid=p=>window.sibCreateId(p,5);"));
console.log("Shared local ID generator compatibility tests passed.");
