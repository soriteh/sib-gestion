import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(new URL("../services/supplier-purchase-summary.js", import.meta.url), "utf8"), context);
const due = invoice => Math.max(0, Number(invoice.amount || 0) - Number(invoice.paid || 0));
const result = context.window.sibSummarizeSupplierPurchases([
  { amount: 100, paid: 25, dueDate: "2026-12-20" },
  { amount: 80, paid: 80, dueDate: "2026-12-19" },
  { amount: 50, paid: 0, dueDate: "2027-01-05" }
], [
  { date: "2026-12-01" }, { date: "2026-11-30" }, { date: "2026-12-21" }
], "2026-12-21", due);
assert.deepEqual(JSON.parse(JSON.stringify(result)), { unpaid: 125, overdue: 75, monthOrders: 2 });
assert.deepEqual(JSON.parse(JSON.stringify(context.window.sibSummarizeSupplierPurchases([], [], "2026-12-21"))), { unpaid: 0, overdue: 0, monthOrders: 0 });
console.log("Supplier purchase summary tests passed.");
