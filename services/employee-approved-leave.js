/* SIB Gestion — détection des congés approuvés actifs à une date. */
(function (global) {
  "use strict";

  function isEmployeeOnApprovedLeave(requests, employeeId, date) {
    if (!Array.isArray(requests) || employeeId == null || !date) return false;
    return requests.some((leave) => leave && leave.emp == employeeId
      && leave.st === "Approuvé" && leave.d1 && leave.d2
      && leave.d1 <= date && leave.d2 >= date);
  }

  global.sibIsEmployeeOnApprovedLeave = isEmployeeOnApprovedLeave;
})(window);
