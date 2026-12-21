/* SIB Gestion — rapprochement des règlements fournisseurs avec le journal de trésorerie. */
(function (root) {
  "use strict";
  function sibReconcileSupplierPayments(payments, entries) {
    payments = Array.isArray(payments) ? payments : [];
    entries = Array.isArray(entries) ? entries : [];
    function isReversed(entry) {
      return !!(entry && (entry.rev != null || entries.some(function (candidate) {
        return candidate && candidate.rev != null && String(candidate.rev) === String(entry.id);
      })));
    }
    return payments.map(function (payment) {
      var linked = entries.filter(function (entry) {
        return entry && payment && payment.id != null && entry.supplierPaymentId != null &&
          String(entry.supplierPaymentId) === String(payment.id);
      });
      var active = linked.filter(function (entry) {
        return entry.t === "depense" && !isReversed(entry);
      });
      var journalAmount = active.reduce(function (sum, entry) {
        return sum + (Number(entry.m) || 0);
      }, 0);
      var paymentAmount = Number(payment && payment.amount) || 0;
      var status = active.length === 0 ? (linked.length ? "Écriture annulée" : "Non rapproché") :
        active.length > 1 ? "Écritures multiples" :
        journalAmount !== paymentAmount ? "Montant différent" : "Rapproché";
      return {
        paymentId: payment && payment.id,
        status: status,
        entryCount: active.length,
        paymentAmount: paymentAmount,
        journalAmount: journalAmount
      };
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibReconcileSupplierPayments;
  if (root) root.sibReconcileSupplierPayments = sibReconcileSupplierPayments;
})(typeof window !== "undefined" ? window : globalThis);
