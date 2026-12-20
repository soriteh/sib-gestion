/* SIB Gestion — normalisation de libellé utilisée pour comparer les articles. */
(function (global) {
  "use strict";
  global.sibNormalizeName = function sibNormalizeName(value) {
    return String(value || "").trim().toLocaleLowerCase("fr");
  };
})(window);
