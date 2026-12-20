/* SIB Gestion — ISO date helper, preserving the legacy UTC date semantics. */
(function (global) {
  "use strict";
  global.sibIsoToday = function sibIsoToday() {
    return new Date().toISOString().slice(0, 10);
  };
})(window);
