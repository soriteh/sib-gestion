import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/client-reference.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String, Number, Math, Date });
const next = window.sibNextClientReference;

assert.equal(typeof next, "function");
assert.equal(next([], 2026), "REFC-2026-0001");
assert.equal(next([{ code: "REFC-2025-0008" }, { code: "REFC-0009" }], 2026), "REFC-2026-0010");
assert.equal(next([{ code: "REFC-2026-0100" }, { code: "OTHER-9999" }], 2026), "REFC-2026-0101");
assert.equal(next([{ code: "REFC-invalid" }, null], 2026), "REFC-2026-0001");
assert.equal(next(null, 2026), "REFC-2026-0001");
assert.ok(index.includes('<script src="./services/client-reference.js"></script>'));
assert.ok(index.includes("return window.sibNextClientReference(S.c, year);"));
console.log("Client reference service compatibility tests passed.");
