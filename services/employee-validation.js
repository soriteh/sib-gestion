/* SIB Gestion — validation pure des données d'un employé. */
(function (global) {
  "use strict";
  global.sibValidateEmployeeData = function sibValidateEmployeeData(data, employees, employeeId, canEditSalary) {
    const d = data || {};
    const list = Array.isArray(employees) ? employees : [];
    if (!d.pn || !d.nm || !d.poste || !d.emb) return "Prénom, nom, poste et date d'embauche sont requis.";
    if (canEditSalary && (d.sal === "" || !(+d.sal >= 0))) return "Le salaire de base est requis (nombre positif).";
    if (d.mail && !/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(d.mail)) return "Email invalide.";
    if (d.tel && !/^\\+?[\\d\\s().-]{6,20}$/.test(d.tel)) return "Téléphone invalide.";
    if ((d.ct === "CDD" || d.ct === "Stage") && !d.fin) return "La date de fin est requise pour un CDD ou un stage.";
    if (d.fin && d.fin < d.emb) return "La date de fin doit suivre la date d'embauche.";
    const duplicate = list.some((employee) => employee
      && String(employee.id) !== String(employeeId == null ? "" : employeeId)
      && ((d.mail && employee.mail && employee.mail.toLowerCase() === d.mail.toLowerCase())
        || (d.cnss && employee.cnss && employee.cnss === d.cnss)));
    if (duplicate) return "Un autre employé a le même email ou le même numéro CNSS.";
    return "";
  };
})(window);
