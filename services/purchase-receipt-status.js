/* SIB Gestion — statut de réception des commandes fournisseurs. */
(function (root) {
  "use strict";
  function getPurchaseOrderReceiptStatus(order, receipts) {
    const related = (Array.isArray(receipts) ? receipts : []).filter(receipt =>
      String(receipt.orderId) === String(order && order.id)
    );
    let anyReceived = false;
    const lines = (order && order.lines) || [];
    const allReceived = lines.length > 0 && lines.every((line, index) => {
      const received = related.reduce((sum, receipt) => sum + ((receipt.lines || [])
        .filter(item => {
          if (item.orderLineIndex != null) return Number(item.orderLineIndex) === index;
          return String(item.name || "").trim().toLowerCase() === String(line.name || "").trim().toLowerCase();
        })
        .reduce((qty, item) => qty + (Number(item.qty) || 0), 0)), 0);
      if (received > 0) anyReceived = true;
      return received >= Number(line.qty || 0);
    });
    if (allReceived) return "Réceptionné";
    if (anyReceived) return "Partiellement reçu";
    return (order && order.status) || "Brouillon";
  }
  root.sibGetPurchaseOrderReceiptStatus = getPurchaseOrderReceiptStatus;
})(window);
