/* SIB Gestion — libellé de date du tableau de présence. */
(function (global) {
  "use strict";
  global.sibAttendanceDayLabel = function sibAttendanceDayLabel(value) {
    return new Date(value + "T12:00:00").toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  };
})(window);
