import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/cloud-conflicts.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String });
const isConflict = window.isCloudVersionConflict;

assert.equal(typeof isConflict, "function");
assert.equal(isConflict({ code: "40001" }), true);
assert.equal(isConflict({ status: 40001 }), true);
assert.equal(isConflict({ message: "Conflit de synchronisation détecté" }), true);
assert.equal(isConflict({ message: "Les données ont changé sur un autre appareil" }), true);
assert.equal(isConflict({ message: "version mismatch" }), true);
assert.equal(isConflict({ message: "serialization failure" }), true);
assert.equal(isConflict({ message: "Erreur réseau temporaire" }), false);
assert.equal(isConflict(null), false);
assert.ok(index.includes('<script src="./services/cloud-conflicts.js"></script>'));
assert.ok(index.includes("function isCloudVersionConflict(error){") === false);
assert.ok(index.includes("const isCloudVersionConflict=window.isCloudVersionConflict;"));
console.log("Extracted cloud-conflict classifier compatibility tests passed.");
