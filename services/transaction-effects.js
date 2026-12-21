/* SIB Gestion — effets comptables d'une écriture de trésorerie. */
(function (root) {
  "use strict";
  function sibGetTransactionEffects(entries, entry) {
    if (entry.rev) {
      var original = entries.find(function (candidate) { return candidate.id == entry.rev; });
      return original ? sibGetTransactionEffects(entries, original).map(function (effect) {
        return [effect[0], -effect[1]];
      }) : [];
    }
    if (entry.t === "recette") return [[entry.a, entry.m]];
    if (entry.t === "depense" || entry.t === "decaissement") return [[entry.a, -entry.m]];
    return [[entry.a, -entry.m], [entry.b, entry.m]];
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibGetTransactionEffects;
  if (root) root.sibGetTransactionEffects = sibGetTransactionEffects;
})(typeof window !== "undefined" ? window : globalThis);
