/* SIB Gestion — French short date/time formatter used by attendance UI. */
(function (global) {
  "use strict";
  global.sibFormatDateTimeFr = function sibFormatDateTimeFr(value) {
    return value ? new Date(value).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—";
  };
})(window);
