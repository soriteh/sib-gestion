/* SIB Gestion — factures clients ouvertes et montant restant à recouvrer. */
(function (root) {
  "use strict";
  function sibSummarizeOpenClientInvoices(invoices, paidAmount) {
    var open = (Array.isArray(invoices) ? invoices : []).filter(function (invoice) {
      return invoice && !invoice.x && invoice.m - paidAmount(invoice) > 0;
    });
    var outstanding = open.reduce(function (sum, invoice) {
      return sum + (invoice.m - paidAmount(invoice));
    }, 0);
    return { invoices: open, outstanding: outstanding };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibSummarizeOpenClientInvoices;
  if (root) root.sibSummarizeOpenClientInvoices = sibSummarizeOpenClientInvoices;
})(typeof window !== "undefined" ? window : globalThis);
