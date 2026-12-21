/* SIB Gestion — sélection des articles au seuil ou sous le seuil de stock. */
(function (root) {
  "use strict";
  function sibGetLowStockItems(items) {
    return (Array.isArray(items) ? items : []).filter(function (item) {
      return item && item.q <= item.s;
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibGetLowStockItems;
  if (root) root.sibGetLowStockItems = sibGetLowStockItems;
})(typeof window !== "undefined" ? window : globalThis);
