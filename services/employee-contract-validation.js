/* SIB Gestion — règles de cohérence des dates de contrat employé. */
(function (global) {
  "use strict";
  function validateEmployeeContractDates(contractType, hireDate, endDate) {
    if ((contractType === "CDD" || contractType === "Stage") && !endDate) return "La date de fin est requise pour un CDD ou un stage.";
    if (endDate && hireDate && endDate < hireDate) return "La date de fin doit suivre la date d'embauche.";
    return "";
  }
  global.sibValidateEmployeeContractDates = validateEmployeeContractDates;
})(window);
