/* SIB Gestion — French month/year display formatter. */
(function (global) {
  "use strict";
  global.sibFormatMonthFr = function sibFormatMonthFr(value) {
    return new Date(value + "-01T12:00").toLocaleDateString("fr-FR", {
      month: "long",
      year: "numeric"
    });
  };
})(window);
