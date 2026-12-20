/* SIB Gestion — classification des notifications historiques. */
(function (root) {
  "use strict";
  root.kind = function kind(message) {
    if (/requis|renseign|^(Aucun|Ajoutez|Choisissez|Saisissez)/i.test(message)) return "wa";
    if (/enregistr|créé|créée|ajouté|ajoutée|modifié|mis à jour|supprimé|annulé|annulée|réinitialis|activé|inscrit|changé|retiré|soldée|approuvé|généré|payé|refusée|marqué|réintégré|validé|effacé|désactivé/i.test(message) && !/impossible|invalide|pas /i.test(message)) return "ok";
    return "er";
  };
})(window);
