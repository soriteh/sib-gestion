import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("index.html", "utf8") + Array.from({ length: 11 }, (_, i) => readFileSync(`scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, "utf8")).join("\n");
assert.ok(html.includes("raw.toLowerCase().replace("),"Template names must be normalized.");
assert.ok(html.includes('replace(/[') && html.includes(']+/g,"_")'),"Whitespace and hyphens must be normalized to underscores.");
assert.ok(html.includes("Modèle WhatsApp "),"Validation message must identify the affected event.");
assert.ok(html.includes("lettres sans accent, chiffres et tirets bas"),"Validation message must explain allowed characters.");
assert.ok(html.includes("sib_alerte_rh"),"Validation message must provide a valid HR example.");
console.log("WhatsApp template name validation regression tests passed.");
