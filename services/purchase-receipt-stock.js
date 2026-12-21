/* SIB Gestion — Mise à jour du stock à la réception fournisseur. */
(function (root) {
  "use strict";
  function sibApplyPurchaseReceiptToStock(stockItems, lines) {
    if (!Array.isArray(stockItems) || !Array.isArray(lines)) throw new TypeError("Stock et lignes de réception doivent être des tableaux.");
    lines.forEach(function (line) {
      var name = String(line && line.name || "");
      var stock = stockItems.find(function (item) {
        return String(item.n || "").toLowerCase() === name.toLowerCase();
      });
      if (!stock) {
        stock = { n: name, q: 0, s: 0 };
        stockItems.push(stock);
      }
      stock.q = (Number(stock.q) || 0) + line.qty;
    });
    return stockItems;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibApplyPurchaseReceiptToStock;
  if (root) root.sibApplyPurchaseReceiptToStock = sibApplyPurchaseReceiptToStock;
})(typeof window !== "undefined" ? window : globalThis);
