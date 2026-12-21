/* SIB Gestion — calculs purs des quantités livrées et restantes. */
(function (root) {
  "use strict";
  function createDeliveryQuantities(normalizeName) {
    const normalize = typeof normalizeName === "function" ? normalizeName : value => String(value || "").trim().toLowerCase();
    const counted = delivery => delivery && ["Partiellement livré", "Livré"].includes(delivery.status);
    function deliveredQty(orderId, name, deliveries, excludeId) {
      return (Array.isArray(deliveries) ? deliveries : []).filter(delivery =>
        delivery.orderId === orderId && delivery.id !== excludeId && counted(delivery)
      ).reduce((sum, delivery) => sum + (delivery.lines || [])
        .filter(line => normalize(line.name) === normalize(name))
        .reduce((qty, line) => qty + (Number(line.qty) || 0), 0), 0);
    }
    function remainingLines(order, deliveries, excludeId) {
      return ((order && order.lines) || []).map(line => ({
        ...line,
        qty: Math.max(0, (Number(line.qty) || 0) - deliveredQty(order.id, line.name, deliveries, excludeId))
      })).filter(line => line.qty > 0);
    }
    function orderProgress(order, deliveries) {
      const lines = (order && order.lines) || [];
      const total = lines.reduce((sum, line) => sum + (Number(line.qty) || 0), 0);
      const delivered = lines.reduce((sum, line) =>
        sum + Math.min(Number(line.qty) || 0, deliveredQty(order.id, line.name, deliveries)), 0);
      return {
        total,
        delivered,
        remaining: Math.max(0, total - delivered),
        status: order.status === "Annulé" ? "Annulé" : delivered <= 0
          ? (order.status || "Brouillon")
          : delivered + 0.000001 >= total ? "Livré" : "Partiellement livré"
      };
    }
    return { deliveredQty, remainingLines, orderProgress };
  }
  root.sibCreateDeliveryQuantities = createDeliveryQuantities;
})(window);
