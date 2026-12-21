/* SIB Gestion — résumé des quantités d'une commande à réceptionner. */
(function (root) {
  "use strict";
  function sibBuildPurchaseReceiptLineSummary(order, receipts, getReceivedQuantity) {
    var lines = order && Array.isArray(order.lines) ? order.lines : [];
    var getQuantity = typeof getReceivedQuantity === "function"
      ? getReceivedQuantity
      : function () { return 0; };
    return lines.map(function (line, index) {
      var received = getQuantity(order.id, index, receipts);
      return {
        index: index,
        name: line && line.name,
        ordered: line && line.qty,
        received: received,
        remaining: Math.max(0, Number(line && line.qty) - received)
      };
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibBuildPurchaseReceiptLineSummary;
  if (root) root.sibBuildPurchaseReceiptLineSummary = sibBuildPurchaseReceiptLineSummary;
})(typeof window !== "undefined" ? window : globalThis);
