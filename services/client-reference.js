/* Pure client-reference generator. Legacy state handling stays in index.html. */
(function (root) {
  "use strict";
  root.sibNextClientReference = function sibNextClientReference(clients, year) {
    const source = Array.isArray(clients) ? clients : [];
    const numericYear = Number(year);
    const safeYear = Number.isFinite(numericYear) ? Math.trunc(numericYear) : new Date().getFullYear();
    let max = 0;
    source.forEach(function (client) {
      const code = String(client && client.code || "");
      if (!code.startsWith("REFC-")) return;
      const match = code.match(/^REFC-(?:[0-9]{4}-)?([0-9]+)$/);
      if (match) max = Math.max(max, Number(match[1]) || 0);
    });
    return "REFC-" + safeYear + "-" + String(max + 1).padStart(4, "0");
  };
})(typeof window !== "undefined" ? window : globalThis);
