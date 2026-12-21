import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/supplier-payment-reconciliation.js", "utf8"), { window });
const reconcile = window.sibReconcileSupplierPayments;
const payments = [
  { id: "p1", amount: 500 },
  { id: "p2", amount: 250 },
  { id: "p3", amount: 100 },
  { id: "p4", amount: 80 },
  { id: "p5", amount: 70 }
];
const entries = [
  { id: "e1", supplierPaymentId: "p1", t: "depense", m: 500 },
  { id: "e3", supplierPaymentId: "p3", t: "depense", m: 90 },
  { id: "e4a", supplierPaymentId: "p4", t: "depense", m: 80 },
  { id: "e4b", supplierPaymentId: "p4", t: "depense", m: 80 },
  { id: "e5", supplierPaymentId: "p5", t: "depense", m: 70 },
  { id: "cancel-e5", t: "annulation", rev: "e5", m: 70, a: "Caisse" },
  { id: "orphan", supplierPaymentId: "other", t: "depense", m: 40 }
];
const result = reconcile(payments, entries);
assert.deepEqual(result.map(x => x.status), [
  "Rapproché", "Non rapproché", "Montant différent", "Écritures multiples", "Écriture annulée"
]);
assert.equal(result[0].journalAmount, 500);
assert.equal(result[1].entryCount, 0);
assert.equal(result[2].journalAmount, 90);
assert.equal(result[3].entryCount, 2);
assert.equal(result[4].journalAmount, 0);
assert.equal(reconcile(null, null).length, 0);
assert.equal(reconcile([{ id: "x", amount: 10 }], [])[0].status, "Non rapproché");
console.log("Supplier payment reconciliation tests passed.");
