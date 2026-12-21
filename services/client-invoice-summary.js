/* SIB Gestion — synthèse des factures et soldes clients. */
(function (root) {
  "use strict";
  function sibSummarizeClientInvoices(invoices, clientId, paidAmount) {
    var rows = (Array.isArray(invoices) ? invoices : []).filter(function (invoice) {
      return invoice && String(invoice.c) === String(clientId) && !invoice.x;
    });
    var billed = rows.reduce(function (sum, invoice) {
      return sum + (Number(invoice.m) || 0);
    }, 0);
    var due = rows.reduce(function (sum, invoice) {
      return sum + Math.max(0, (Number(invoice.m) || 0) - paidAmount(invoice));
    }, 0);
    return { invoices: rows, billed: billed, due: due };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibSummarizeClientInvoices;
  if (root) root.sibSummarizeClientInvoices = sibSummarizeClientInvoices;
})(typeof window !== "undefined" ? window : globalThis);
