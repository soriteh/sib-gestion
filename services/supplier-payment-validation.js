/* SIB Gestion — validation pure d'un règlement de facture fournisseur. */
(function (root) {
  "use strict";
  function sibValidateSupplierPayment(input) {
    input = input || {};
    var value = Number(input.amount);
    var due = Number(input.due) || 0;
    if (!Number.isFinite(value) || value <= 0 || value > due || Math.floor(value) !== value) {
      return { valid: false, reason: "invalid-amount" };
    }
    var account = input.account;
    if (["Caisse", "Banque", "Mobile Money"].indexOf(account) < 0) {
      return { valid: false, reason: "invalid-account" };
    }
    if (input.balanceAvailable !== true || Number(input.balance) < value) {
      return { valid: false, reason: "insufficient-balance" };
    }
    return { valid: true, amount: Math.round(value), account: account };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibValidateSupplierPayment;
  if (root) root.sibValidateSupplierPayment = sibValidateSupplierPayment;
})(typeof window !== "undefined" ? window : globalThis);
