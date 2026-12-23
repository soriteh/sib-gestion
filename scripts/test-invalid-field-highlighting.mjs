import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html=readFileSync("index.html","utf8");
assert.match(html,/input\.field-error,select\.field-error,textarea\.field-error/,"Invalid fields must have red styling.");
assert.match(html,/setAttribute\("aria-invalid","true"\)/,"Invalid fields must expose accessible error state.");
assert.match(html,/classList\.add\("field-error"\)/,"Validation must mark invalid fields.");
assert.match(html,/waEvents\.map\(k=>\["wa_tpl_"/,"WhatsApp template errors must highlight their matching input.");
assert.match(html,/first\.scrollIntoView/,"First invalid field must be brought into view.");
console.log("SIB invalid field highlighting regression tests passed.");
