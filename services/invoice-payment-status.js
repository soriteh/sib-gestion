/* SIB Gestion — statut métier d'une facture client selon ses règlements. */
(function (root) {
  "use strict";
  function sibGetInvoicePaymentStatus(invoice, paidAmount) {
    const paid = Number(paidAmount) || 0;
    if (!invoice) return { label: "Impayée", className: "no" };
    const amount = invoice.m;
    if (invoice.x) return { label: "Annulée", className: "mu" };
    if (paid >= amount) return { label: "Payée", className: "ok" };
    if (paid > 0) return { label: "Partielle", className: "wa" };
    return { label: "Impayée", className: "no" };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibGetInvoicePaymentStatus;
  if (root) root.sibGetInvoicePaymentStatus = sibGetInvoicePaymentStatus;
})(typeof window !== "undefined" ? window : globalThis);
