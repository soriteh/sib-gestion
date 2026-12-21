import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const window = {};
vm.runInNewContext(readFileSync("services/open-client-invoice-summary.js", "utf8"), { window });
const summarize = window.sibSummarizeOpenClientInvoices;
const invoices = [
  { id: "paid", m: 1000 },
  { id: "partial", m: 900 },
  { id: "unpaid", m: 500 },
  { id: "void", m: 700, x: true },
  null
];
const paid = invoice => invoice.id === "paid" ? 1000 : invoice.id === "partial" ? 350 : 0;
const result = summarize(invoices, paid);
assert.deepEqual(JSON.parse(JSON.stringify(result)), {
  invoices: [invoices[1], invoices[2]],
  outstanding: 1050
});
assert.deepEqual(JSON.parse(JSON.stringify(summarize(null, () => 0))), {
  invoices: [], outstanding: 0
});
console.log("Open client invoice summary tests passed.");
