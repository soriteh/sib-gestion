import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/format-money-gnf.js", "utf8");
const source = readFileSync("bons-commande-livraison.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window });
assert.equal(window.sibFormatMoneyGNF(1250000), "1 250 000 GNF");
assert.equal(window.sibFormatMoneyGNF(0), "0 GNF");
assert.equal(window.sibFormatMoneyGNF("2500"), "2 500 GNF");
assert.equal(window.sibFormatMoneyGNF(-1500), "-1 500 GNF");
assert.equal(window.sibFormatMoneyGNF("invalid"), "0 GNF");
assert.ok(index.includes('<script src="./services/format-money-gnf.js"></script>'));
assert.ok(index.indexOf("format-money-gnf.js") < index.indexOf("bons-commande-livraison.js"));
assert.ok(source.includes('money=n=>window.sibFormatMoneyGNF(n)'));
console.log("GNF money formatter compatibility tests passed.");
