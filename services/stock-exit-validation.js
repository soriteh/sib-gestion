/* SIB Gestion — validation pure d'une sortie de stock. */
(function (root) {
  "use strict";
  function sibValidateStockExit(item, quantity) {
    if (!item) return { valid: false, reason: "missing-item" };
    if (!(quantity > 0) || quantity > item.q) return { valid: false, reason: "invalid-quantity" };
    return { valid: true, reason: null };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibValidateStockExit;
  if (root) root.sibValidateStockExit = sibValidateStockExit;
})(typeof window !== "undefined" ? window : globalThis);
