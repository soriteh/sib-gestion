import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const service = readFileSync("services/cloud-errors.js", "utf8");
const index = readFileSync("index.html", "utf8");
const window = {};
vm.runInNewContext(service, { window, String });
const isMissingCloudSessionError = window.isMissingCloudSessionError;

assert.equal(typeof isMissingCloudSessionError, "function");
assert.equal(isMissingCloudSessionError(new Error("Auth session missing!")), true);
assert.equal(isMissingCloudSessionError({ message: "La session est expirée" }), true);
assert.equal(isMissingCloudSessionError("session absente"), true);
assert.equal(isMissingCloudSessionError(new Error("Network request failed")), false);
assert.equal(isMissingCloudSessionError(null), false);
assert.ok(index.includes('<script src="./services/cloud-errors.js"></script>'));
assert.ok(!index.includes("function isMissingCloudSessionError(error)"));

console.log("Extracted cloud session error utility compatibility tests passed.");
