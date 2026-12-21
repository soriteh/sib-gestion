/* SIB Gestion — résolution de l'écriture d'origine d'une contrepassation. */
(function (root) {
  "use strict";
  function sibGetReversedTransaction(entries, entry) {
    return entries.find(function (candidate) {
      return candidate.id == entry.rev;
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibGetReversedTransaction;
  if (root) root.sibGetReversedTransaction = sibGetReversedTransaction;
})(typeof window !== "undefined" ? window : globalThis);
