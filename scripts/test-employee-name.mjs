import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/employee-name.js", "utf8"), { window, String, Array });
const resolve = window.sibResolveEmployeeName;
const format = window.sibFormatEmployeeDisplayName;

assert.equal(format({ pn: "Aminata", nm: "Diallo" }), "Aminata Diallo");
assert.equal(format({ pn: "Mamadou", nm: "" }), "Mamadou");
assert.equal(format({ pn: "", nm: "Camara" }), "Camara");

assert.equal(resolve("e1", [{ id: "e1", nom: "Aminata Diallo" }], []), "Aminata Diallo");
assert.equal(resolve("auth-2", [{ id: "e2", auth_id: "auth-2", name: "Mamadou" }], []), "Mamadou");
assert.equal(resolve("u1", [], [{ id: "u1", full_name: "Utilisateur Test" }]), "Utilisateur Test");
assert.equal(resolve("u2", [], [{ id: "u2" }]), "Utilisateur u2");
assert.equal(resolve("123456789", [], []), "Utilisateur 12345678");
assert.equal(resolve("e3", null, null), "Utilisateur e3");
console.log("Employee name resolution tests passed.");
