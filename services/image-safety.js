/* SIB Gestion — URL d’image sûre, API globale conservée pour les modules historiques. */
(function (root) {
  "use strict";
  root.safeImageSrc = function safeImageSrc(value) {
    const src = String(value || "").trim();
    if (/^https:\/\//i.test(src) && !/[\s"'<>]/.test(src)) return src;
    if (/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/i.test(src)) return src;
    return "";
  };
})(window);
