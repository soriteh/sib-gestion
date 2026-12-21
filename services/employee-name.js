/* SIB Gestion — résolution pure du nom d'un employé ou utilisateur. */
(function (global) {
  "use strict";

  function displayName(record, fallback) {
    if (!record) return fallback;
    return record.nom || record.name || record.full_name || record.email || fallback;
  }

  function formatEmployeeDisplayName(employee) {
    return (employee.pn + " " + employee.nm).trim();
  }

  function resolveEmployeeName(id, employees, users) {
    const key = String(id);
    const employeeList = Array.isArray(employees) ? employees : [];
    const employee = employeeList.find((item) => item
      && [item.id, item.auth_id, item.user_id, item.uid]
        .some((value) => value != null && String(value) === key));
    if (employee) return displayName(employee, "Employé");

    const userList = Array.isArray(users) ? users : [];
    const user = userList.find((item) => item
      && [item.id, item.auth_id, item.user_id]
        .some((value) => value != null && String(value) === key));
    return displayName(user, "Utilisateur " + key.slice(0, 8));
  }

  global.sibFormatEmployeeDisplayName = formatEmployeeDisplayName;
  global.sibResolveEmployeeName = resolveEmployeeName;
})(window);
