/* SIB Gestion — détection pure des écritures comptables contrepassées. */
(function (root) {
  "use strict";
  function sibIsTransactionReversed(entries, entry) {
    return entries.some(function (candidate) {
      return candidate.rev == entry.id;
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibIsTransactionReversed;
  if (root) root.sibIsTransactionReversed = sibIsTransactionReversed;
})(typeof window !== "undefined" ? window : globalThis);
