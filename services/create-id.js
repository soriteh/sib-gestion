/* SIB Gestion — identifiant local avec préfixe, horodatage et suffixe aléatoire. */
(function (global) {
  "use strict";
  global.sibCreateId = function sibCreateId(prefix) {
    return prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
  };
})(window);
