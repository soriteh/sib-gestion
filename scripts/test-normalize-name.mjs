import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/normalize-name.js", "utf8");
const index = readFileSync("index.html", "utf8");
const moduleSource = readFileSync("bons-commande-livraison.js", "utf8");
const window = {};
vm.runInNewContext(service, { window });
assert.equal(window.sibNormalizeName("  Équipement RÉSEAU  "), "équipement réseau");
assert.equal(window.sibNormalizeName(null), "");
assert.equal(window.sibNormalizeName(0), "");
assert.ok(index.includes('<script src="./services/normalize-name.js"></script>'));
assert.ok(moduleSource.includes("const normName=s=>window.sibNormalizeName(s)"));
console.log("Name normalization compatibility tests passed.");
