/* SIB Gestion — validation des quantités réceptionnées par ligne de commande. */
(function (root) {
  "use strict";
  function validatePurchaseReceiptQuantities(order, receipts, lines) {
    const orderLines = order && Array.isArray(order.lines) ? order.lines : [];
    const history = Array.isArray(receipts) ? receipts : [];
    const selected = Array.isArray(lines) ? lines : [];
    for (const line of selected) {
      const index = Number(line && line.orderLineIndex);
      const orderedLine = orderLines[index];
      if (!orderedLine || !Number.isInteger(index) || index < 0 || index >= orderLines.length) {
        return { valid: false, line: line, remaining: 0, reason: "invalid-line" };
      }
      const already = history.filter(receipt => String(receipt.orderId) === String(order && order.id))
        .reduce((sum, receipt) => sum + (Array.isArray(receipt.lines) ? receipt.lines : [])
          .filter(item => Number(item.orderLineIndex) === index)
          .reduce((qty, item) => qty + Number(item.qty || 0), 0), 0);
      const remaining = Math.max(0, (Number(orderedLine.qty) || 0) - already);
      const quantity = Number(line.qty);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > remaining) {
        return { valid: false, line: line, remaining: remaining, reason: "quantity-exceeds-remaining" };
      }
    }
    return { valid: true };
  }
  root.sibValidatePurchaseReceiptQuantities = validatePurchaseReceiptQuantities;
})(window);
