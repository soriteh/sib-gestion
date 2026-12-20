/* SIB Gestion — libellés de dates des modules Achats et Contrats.
 * Les deux fonctions conservent volontairement leurs règles historiques distinctes.
 */
(function(root){
 "use strict";
 root.sibSupplierDateLabel=function(value){return value?new Date(value+"T00:00:00").toLocaleDateString("fr-FR"):"—";};
 root.sibContractDateLabel=function(value){if(!value)return "—";var date=new Date(value+"T00:00:00");return Number.isNaN(date.getTime())?"—":date.toLocaleDateString("fr-FR");};
})(window);
