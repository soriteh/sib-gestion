import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/bytes-to-hex.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, Uint8Array });
assert.equal(window.sibBytesToHex(new Uint8Array([0, 1, 15, 16, 255])), "00010f10ff");
assert.equal(window.sibBytesToHex(new Uint8Array([171, 205]).buffer), "abcd");
assert.equal(window.sibBytesToHex(new Uint8Array([])), "");
assert.ok(index.includes('<script src="./services/bytes-to-hex.js"></script>'));
assert.ok(index.includes("const hx=window.sibBytesToHex"));
console.log("Byte-to-hex compatibility tests passed.");
