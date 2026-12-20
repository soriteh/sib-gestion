/* SIB Gestion — identifiant local avec préfixe, horodatage et suffixe aléatoire. */
(function (global) {
  "use strict";
  global.sibCreateId = function sibCreateId(prefix, suffixLength) {
    return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 2 + (Number.isInteger(suffixLength) && suffixLength > 0 ? suffixLength : 6));
  };
})(window);
