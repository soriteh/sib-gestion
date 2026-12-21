/* SIB Gestion — rapprochement des règlements fournisseurs avec le journal de trésorerie. */
(function (root) {
  "use strict";
  function sibReconcileSupplierPayments(payments, entries) {
    payments = Array.isArray(payments) ? payments : [];
    entries = Array.isArray(entries) ? entries : [];
    return payments.map(function (payment) {
      var linked = entries.filter(function (entry) {
        return entry && payment && payment.id != null && entry.supplierPaymentId != null &&
          String(entry.supplierPaymentId) === String(payment.id);
      });
      var journalAmount = linked.reduce(function (sum, entry) {
        return sum + (Number(entry.m) || 0);
      }, 0);
      var paymentAmount = Number(payment && payment.amount) || 0;
      var status = linked.length === 0 ? "Non rapproché" :
        linked.length > 1 ? "Écritures multiples" :
        journalAmount !== paymentAmount ? "Montant différent" : "Rapproché";
      return {
        paymentId: payment && payment.id,
        status: status,
        entryCount: linked.length,
        paymentAmount: paymentAmount,
        journalAmount: journalAmount
      };
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibReconcileSupplierPayments;
  if (root) root.sibReconcileSupplierPayments = sibReconcileSupplierPayments;
})(typeof window !== "undefined" ? window : globalThis);
