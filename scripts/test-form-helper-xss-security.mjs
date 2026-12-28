import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8") + Array.from({ length: 11 }, (_, i) => fs.readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");
assert.ok(html.includes('const F=(id,l,t="text",o=0,v="")=>`<div><label for="${esc(id)}">${esc(l)}</label>'));
assert.ok(html.includes('value="${esc(v??"")}"'));
assert.ok(html.includes('F("enm","Prénom","text",0,u.pn)'));
assert.ok(html.includes('F("enm2","Nom","text",0,u.nm)'));
assert.ok(html.includes('F("eml","Email","email",0,u.mail||"")'));
console.log("SIB form helper XSS checks passed.");
