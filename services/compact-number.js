/* SIB Gestion — formatage compact des nombres pour les indicateurs. */
(function (global) {
  "use strict";
  global.sibCompactNumber = function sibCompactNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "0";
    const absolute = Math.abs(number);
    const sign = number < 0 ? "-" : "";
    if (absolute >= 1e6) return sign + (absolute / 1e6).toFixed(1).replace(".0", "") + " M";
    if (absolute >= 1e3) return sign + Math.round(absolute / 1e3) + " k";
    return String(Math.round(absolute));
  };
})(window);
