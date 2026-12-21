/* SIB Gestion — calcul pur des montants encaissés sur les factures clients. */
(function (root) {
  "use strict";
  function sibCalculateInvoicePaid(entries, invoice) {
    if (!Array.isArray(entries) || !invoice) return 0;
    return entries.filter(function (entry) {
      if (!entry || entry.t !== "recette" || entry.fac != invoice.id || entry.rev) return false;
      return !entries.some(function (candidate) {
        return candidate && candidate.rev == entry.id;
      });
    }).reduce(function (sum, entry) {
      return sum + (Number(entry.m) || 0);
    }, 0);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibCalculateInvoicePaid;
  if (root) root.sibCalculateInvoicePaid = sibCalculateInvoicePaid;
})(typeof window !== "undefined" ? window : globalThis);
