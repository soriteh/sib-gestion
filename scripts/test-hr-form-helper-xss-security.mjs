import assert from "node:assert/strict";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8") + Array.from({ length: 11 }, (_, i) => fs.readFileSync(new URL(`../scripts/legacy-inline/inline-${String(i + 1).padStart(2, "0")}.js`, import.meta.url), "utf8")).join("\n");
assert.ok(html.includes('const fld=(id,l,v="",t="text",x="")=>`<div><label for="${esc(id)}">${esc(l)}</label>'));
assert.ok(html.includes('const sel=(id,l,o,v)=>`<div><label for="${esc(id)}">${esc(l)}</label>'));
assert.ok(html.includes('const bdg=(t,c)=>`<span class="bd ${esc(c)}">'));
assert.ok(html.includes('p=(l,v)=>`<div><label>${esc(l)}</label>'));
console.log("SIB HR form helper XSS checks passed.");
