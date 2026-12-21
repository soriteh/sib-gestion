import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const window = {};
vm.runInNewContext(readFileSync("services/invoice-payment-status.js", "utf8"), { window });
const status = window.sibGetInvoicePaymentStatus;
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: 1000 }, 0))), { label: "Impayée", className: "no" });
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: 1000 }, 250))), { label: "Partielle", className: "wa" });
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: 1000 }, 1000))), { label: "Payée", className: "ok" });
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: 1000 }, 1200))), { label: "Payée", className: "ok" });
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: 1000, x: true }, 1000))), { label: "Annulée", className: "mu" });
assert.deepEqual(JSON.parse(JSON.stringify(status(null, 0))), { label: "Impayée", className: "no" });
assert.deepEqual(JSON.parse(JSON.stringify(status({ m: "invalid" }, "invalid"))), { label: "Impayée", className: "no" });
console.log("Invoice payment status tests passed.");
