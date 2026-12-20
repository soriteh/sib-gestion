/* SIB Gestion — automatic theme selection based on local hour. */
(function (global) {
  "use strict";
  global.sibHourlyTheme = function sibHourlyTheme() {
    var hour = new Date().getHours();
    return (hour >= 7 && hour < 19) ? "light" : "dark";
  };
})(window);
