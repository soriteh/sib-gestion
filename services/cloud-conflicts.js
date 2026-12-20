/* SIB Gestion — classification des conflits de version cloud. */
(function (root) {
  "use strict";
  root.isCloudVersionConflict = function isCloudVersionConflict(error) {
    const code = String(error?.code || error?.status || "");
    const message = String(error?.message || error || "");
    return code === "40001" || /conflit de synchronisation|données ont changé sur un autre appareil|version.*(changed|mismatch|conflict)|serialization failure/i.test(message);
  };
})(window);
