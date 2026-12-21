/* SIB Gestion — calcul pur des règlements et soldes des factures fournisseurs. */
(function (root) {
  "use strict";
  function createSupplierInvoiceAccounting(payments) {
    const list = Array.isArray(payments) ? payments : [];
    function paid(invoice) {
      return list.filter(payment => String(payment.invoiceId) === String(invoice && invoice.id))
        .reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0);
    }
    function due(invoice) {
      return Math.max(0, (Number(invoice && invoice.amount) || 0) - paid(invoice));
    }
    return { paid, due };
  }
  root.sibCreateSupplierInvoiceAccounting = createSupplierInvoiceAccounting;
})(window);
