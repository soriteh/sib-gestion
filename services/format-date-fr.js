/* SIB Gestion — legacy YYYY-MM-DD to DD/MM/YYYY display formatter. */
(function (global) {
  "use strict";
  global.sibFormatDateFr = function sibFormatDateFr(value) {
    return value ? value.slice(8) + "/" + value.slice(5, 7) + "/" + value.slice(0, 4) : "—";
  };
})(window);
