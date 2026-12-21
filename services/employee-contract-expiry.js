/* SIB Gestion — comptage des contrats arrivant à échéance. */
(function (global) {
  "use strict";

  function countExpiringEmployeeContracts(employees, today, horizon) {
    if (!Array.isArray(employees) || !today || !horizon) return 0;
    return employees.filter((employee) => employee
      && employee.fin
      && employee.fin >= today
      && employee.fin <= horizon).length;
  }

  global.sibCountExpiringEmployeeContracts = countExpiringEmployeeContracts;
})(window);
