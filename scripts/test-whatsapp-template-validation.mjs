import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("index.html","utf8");
assert.match(html,/raw\.toLowerCase\(\)\.replace\(\/[\\\\s-]\+\/g,"_"\)/,"Template names must normalize spaces and hyphens.");
assert.match(html,/Modèle WhatsApp .*lettres sans accent, chiffres et tirets bas/,"Validation error must explain allowed characters.");
assert.match(html,/sib_alerte_rh/,"Validation message must provide a valid HR example.");
console.log("WhatsApp template name validation regression tests passed.");
