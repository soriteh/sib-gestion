/* SIB Gestion — agrégats du tableau de bord achats fournisseurs. */
(function (root) {
  "use strict";
  function summarizeSupplierPurchases(invoices, orders, today, invoiceDue) {
    const list = Array.isArray(invoices) ? invoices : [];
    const purchaseOrders = Array.isArray(orders) ? orders : [];
    const currentDate = String(today || "");
    const currentMonth = currentDate.slice(0, 7);
    const due = typeof invoiceDue === "function" ? invoiceDue : function (invoice) {
      return Math.max(0, (Number(invoice && invoice.amount) || 0));
    };
    return {
      unpaid: list.reduce((sum, invoice) => sum + due(invoice), 0),
      overdue: list.filter(invoice => due(invoice) > 0 && invoice.dueDate && invoice.dueDate < currentDate)
        .reduce((sum, invoice) => sum + due(invoice), 0),
      monthOrders: purchaseOrders.filter(order => String(order.date || "").slice(0, 7) === currentMonth).length
    };
  }
  root.sibSummarizeSupplierPurchases = summarizeSupplierPurchases;
})(window);
