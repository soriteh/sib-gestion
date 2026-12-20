/* SIB Gestion — pure line total calculation, preserving legacy numeric coercion. */
(function (global) {
  "use strict";
  global.sibLineTotal = function sibLineTotal(lines) {
    return lines.reduce((sum, line) => sum + (Number(line.qty) || 0) * (Number(line.price) || 0), 0);
  };
})(window);
