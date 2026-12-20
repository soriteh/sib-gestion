import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const index = readFileSync("index.html", "utf8");
const source = readFileSync("bons-commande-livraison.js", "utf8");
assert.ok(index.includes('<script src="./services/iso-today.js"></script>'));
assert.ok(index.indexOf("iso-today.js") < index.indexOf("bons-commande-livraison.js"));
assert.ok(source.includes("const today=()=>window.sibIsoToday(), money="));
assert.doesNotMatch(source, /const today=\(\)=>new Date\(\)\.toISOString\(\)\.slice\(0,10\), money=/);
console.log("Order and delivery date helper reuse tests passed.");
