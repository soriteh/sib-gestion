/* SIB Gestion — fonctions pures du récapitulatif mensuel des présences. */
(function (global) {
  "use strict";

  function countAttendanceStatus(attendanceByDate, employeeId, status, monthStart, monthEnd) {
    if (!attendanceByDate || !monthStart || !monthEnd) return 0;
    return Object.keys(attendanceByDate).filter((date) => date >= monthStart && date <= monthEnd
      && ((attendanceByDate[date] || {})[employeeId] || {}).s == status).length;
  }

  function countApprovedLeaveDays(requests, employeeId, monthStart, monthEnd, workingDays, includeSaturday) {
    if (!Array.isArray(requests) || typeof workingDays !== "function" || !monthStart || !monthEnd) return 0;
    return requests.filter((leave) => leave && leave.emp == employeeId && leave.st === "Approuvé"
      && leave.d1 <= monthEnd && leave.d2 >= monthStart)
      .reduce((total, leave) => total + (Number(workingDays(
        leave.d1 > monthStart ? leave.d1 : monthStart,
        leave.d2 < monthEnd ? leave.d2 : monthEnd,
        includeSaturday
      )) || 0), 0);
  }

  global.sibCountAttendanceStatus = countAttendanceStatus;
  global.sibCountApprovedLeaveDays = countApprovedLeaveDays;
})(window);
