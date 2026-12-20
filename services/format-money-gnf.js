/* SIB Gestion — GNF amount formatter. Keeps the legacy French locale output. */
(function (global) {
  "use strict";
  global.sibFormatMoneyGNF = function sibFormatMoneyGNF(value) {
    return (Number(value) || 0).toLocaleString("fr-FR") + " GNF";
  };
})(window);
