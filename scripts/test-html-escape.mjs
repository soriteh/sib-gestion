import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/html-escape.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String });
const esc = window.sibEscapeHtml;

assert.equal(typeof esc, "function");
assert.equal(esc('<tag attr="x">&'), '&lt;tag attr=&quot;x&quot;&gt;&amp;');
assert.equal(esc("plain text"), "plain text");
assert.equal(esc(null), "null");
assert.equal(esc(42), "42");
assert.equal(esc("a'b"), "a&#39;b");
assert.ok(index.includes('<script src="./services/html-escape.js"></script>'));
assert.ok(index.includes("const esc=window.sibEscapeHtml;"));
assert.ok(index.includes("const esc=v=>window.sibEscapeHtml(v==null?\"\" :v);") || index.includes('const esc=v=>window.sibEscapeHtml(v==null?"":v);'));
assert.ok(index.indexOf("html-escape.js") < index.indexOf('id="sib-internal-communication"'));
assert.ok(!index.includes('const esc=s=>String(s).replace(/[&<>"]/g'));
console.log("Extracted HTML-escape utility compatibility tests passed.");
