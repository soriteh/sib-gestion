import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const wordsSource = readFileSync("services/number-to-words.js", "utf8");
const source = readFileSync("services/amount-with-currency.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(wordsSource, { window, Number, Math, String });
vm.runInNewContext(source, { window, Number });

assert.equal(typeof window.montantEnLettresAvecDevise, "function");
assert.equal(window.montantEnLettresAvecDevise(0), "zéro Francs Guinéens");
assert.equal(window.montantEnLettresAvecDevise(125000), "cent vingt-cinq mille Francs Guinéens");
assert.equal(window.montantEnLettresAvecDevise(-42), "moins quarante-deux Francs Guinéens");
assert.ok(index.includes('<script src="./services/number-to-words.js"></script>'));
assert.ok(index.includes('<script src="./services/amount-with-currency.js"></script>'));
assert.ok(index.indexOf("number-to-words.js") < index.indexOf("amount-with-currency.js"));
assert.ok(index.indexOf("amount-with-currency.js") < index.indexOf("const SV0="));
assert.doesNotMatch(index, /function montantEnLettresAvecDevise\(value\)\{/);

console.log("Extracted amount-with-currency utility compatibility tests passed.");
