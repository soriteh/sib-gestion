/* SIB Gestion — agrégation pure des soldes par compte de trésorerie. */
(function (root) {
  "use strict";
  function sibCalculateTreasuryBalances(entries, getEffects) {
    var balances = { Caisse: 0, Banque: 0, "Mobile Money": 0 };
    entries = Array.isArray(entries) ? entries : [];
    if (typeof getEffects !== "function") return balances;
    entries.forEach(function (entry) {
      var effects = getEffects(entry);
      if (!Array.isArray(effects)) return;
      effects.forEach(function (effect) {
        if (!Array.isArray(effect) || effect.length < 2) return;
        balances[effect[0]] += effect[1];
      });
    });
    return balances;
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibCalculateTreasuryBalances;
  if (root) root.sibCalculateTreasuryBalances = sibCalculateTreasuryBalances;
})(typeof window !== "undefined" ? window : globalThis);
