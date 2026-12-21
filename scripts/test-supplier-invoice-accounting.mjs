import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/supplier-invoice-accounting.js", "utf8"), { window });
const payments = [
  { invoiceId: "f1", amount: 300 },
  { invoiceId: "f1", amount: 200 },
  { invoiceId: "f2", amount: 900 },
  { invoiceId: "other", amount: 50 }
];
const accounting = window.sibCreateSupplierInvoiceAccounting(payments);
assert.equal(accounting.paid({ id: "f1", amount: 1000 }), 500);
assert.equal(accounting.due({ id: "f1", amount: 1000 }), 500);
assert.equal(accounting.due({ id: "f2", amount: 700 }), 0);
assert.equal(accounting.due({ id: "f3", amount: 1200 }), 1200);
assert.equal(accounting.paid({ id: "f3" }), 0);
assert.equal(window.sibCreateSupplierInvoiceAccounting(null).due({ amount: 500 }), 500);
let currentPayments = [{ invoiceId: "dynamic", amount: 100 }];
const dynamicAccounting = window.sibCreateSupplierInvoiceAccounting(() => currentPayments);
assert.equal(dynamicAccounting.due({ id: "dynamic", amount: 500 }), 400);
currentPayments = [{ invoiceId: "dynamic", amount: 450 }];
assert.equal(dynamicAccounting.paid({ id: "dynamic" }), 450);
assert.equal(dynamicAccounting.due({ id: "dynamic", amount: 500 }), 50);
console.log("Supplier invoice accounting tests passed.");
