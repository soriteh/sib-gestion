/* SIB Gestion — classification des erreurs de session cloud. */
(function (root) {
  "use strict";
  root.isMissingCloudSessionError = function isMissingCloudSessionError(error) {
    return /session absente|session.*(?:expir|missing)|auth session missing/i.test(String(error?.message || error || ""));
  };
})(window);
