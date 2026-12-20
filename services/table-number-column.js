/* Pure helper for identifying an existing leading row-number column. */
(function (root) {
  "use strict";
  root.sibHasNumberColumn = function sibHasNumberColumn(headers) {
    if (!headers || !headers.length) return false;
    const first = String(headers[0]).trim().toLowerCase().replace(/\s/g, "");
    return ["n°", "nº", "no", "no.", "numero", "numéro", "#", "n"].indexOf(first) !== -1;
  };
})(typeof window !== "undefined" ? window : globalThis);
