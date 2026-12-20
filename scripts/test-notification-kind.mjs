import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/notification-kind.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window });
const kind = window.kind;

assert.equal(typeof kind, "function");
assert.equal(kind("Le nom est requis"), "wa");
assert.equal(kind("Ajoutez un client"), "wa");
assert.equal(kind("Client enregistré"), "ok");
assert.equal(kind("Facture créée"), "ok");
assert.equal(kind("Impossible d'enregistrer"), "er");
assert.equal(kind("Erreur inconnue"), "er");
assert.ok(index.includes('<script src="./services/notification-kind.js"></script>'));
assert.ok(index.includes("t=t||window.kind(m)"));
assert.ok(!index.includes("function kind(m)"));

console.log("Extracted notification classifier compatibility tests passed.");
