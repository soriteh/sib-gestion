/* Shared HTML escaping utility. Keeps the legacy global API available. */
(function (root) {
  "use strict";
  root.sibEscapeHtml = function sibEscapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
