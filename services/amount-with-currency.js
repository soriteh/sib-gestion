/* SIB Gestion — amount in French words with the legacy Guinean currency label. */
(function (global) {
  "use strict";
  global.montantEnLettresAvecDevise = function montantEnLettresAvecDevise(value) {
    const devise = "Francs Guinéens";
    return (Number(value) < 0 ? "moins " : "") + global.montantEnLettres(value) + " " + devise;
  };
})(window);
