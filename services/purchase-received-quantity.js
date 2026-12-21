/* SIB Gestion — Quantités déjà réceptionnées par ligne de commande. */
(function (root) {
  "use strict";
  function sibGetPurchaseReceivedQuantity(orderId, lineIndex, receipts) {
    return (Array.isArray(receipts) ? receipts : [])
      .filter(function (receipt) { return String(receipt.orderId) === String(orderId); })
      .reduce(function (sum, receipt) {
        return sum + (Array.isArray(receipt.lines) ? receipt.lines : [])
          .filter(function (line) { return line.orderLineIndex === lineIndex; })
          .reduce(function (lineSum, line) { return lineSum + Number(line.qty || 0); }, 0);
      }, 0);
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibGetPurchaseReceivedQuantity;
  if (root) root.sibGetPurchaseReceivedQuantity = sibGetPurchaseReceivedQuantity;
})(typeof window !== "undefined" ? window : globalThis);
