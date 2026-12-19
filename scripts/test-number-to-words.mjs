import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync("services/number-to-words.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(source, { window, Number, Math, String });

assert.equal(typeof window.montantEnLettres, "function");
assert.equal(window.montantEnLettres(0), "zéro");
assert.equal(window.montantEnLettres(1), "un");
assert.equal(window.montantEnLettres(21), "vingt et un");
assert.equal(window.montantEnLettres(71), "soixante et onze");
assert.equal(window.montantEnLettres(80), "quatre-vingts");
assert.equal(window.montantEnLettres(200), "deux cents");
assert.equal(window.montantEnLettres(1000), "mille");
assert.equal(window.montantEnLettres(125000), "cent vingt-cinq mille");
assert.equal(window.montantEnLettres(-42), "quarante-deux");
assert.match(index, /<script src="\.\/services\/number-to-words\.js"><\/script>\s*<script>\s*const SV0=/,
  "The extracted utility must load before the legacy application script");
assert.doesNotMatch(index, /function montantEnLettres\(value\)\{/,
  "The original inline implementation must not remain duplicated");

console.log("Extracted number-to-words utility compatibility tests passed.");
