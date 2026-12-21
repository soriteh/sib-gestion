import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/client-invoice-summary.js", "utf8"), { window });
const summarize = window.sibSummarizeClientInvoices;
const invoices = [
  { id: "a", c: 1, m: 1000 },
  { id: "b", c: "1", m: 500 },
  { id: "c", c: 1, m: 900, x: true },
  { id: "d", c: 2, m: 300 },
  null
];
const paid = invoice => invoice.id === "a" ? 400 : invoice.id === "b" ? 700 : 0;
const result = summarize(invoices, "1", paid);
assert.deepEqual(JSON.parse(JSON.stringify(result)), {
  invoices: [invoices[0], invoices[1]],
  billed: 1500,
  due: 600
});
assert.deepEqual(JSON.parse(JSON.stringify(summarize(invoices, 2, () => 0))), {
  invoices: [invoices[3]], billed: 300, due: 300
});
assert.deepEqual(JSON.parse(JSON.stringify(summarize(invoices, 3, () => 0))), {
  invoices: [], billed: 0, due: 0
});
console.log("Client invoice summary tests passed.");
