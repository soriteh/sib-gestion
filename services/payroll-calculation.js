/* SIB Gestion — calcul pur des éléments de paie. */
(function (global) {
  "use strict";
  global.sibCalculatePayroll = function sibCalculatePayroll(pay, rules) {
    const b = pay || {};
    const r = rules || {};
    const gross = Math.max(0, Math.round((+b.base || 0) + (+b.pri || 0) - (+b.abs || 0)));
    const employeeContribution = Math.round(gross * (+r.cs || 0) / 100);
    const employerContribution = Math.round(gross * (+r.cp || 0) / 100);
    const deductions = employeeContribution + (+b.imp || 0) + (+b.av || 0) + (+b.aut || 0);
    return {
      brut: gross,
      cs: employeeContribution,
      cp: employerContribution,
      ret: deductions,
      net: gross - deductions,
      cout: gross + employerContribution
    };
  };
})(window);
