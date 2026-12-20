/* SIB Gestion — calculs purs des soldes de congés annuels. */
(function (global) {
  "use strict";

  function accruedDays(startDate, asOfDate, monthlyAccrual, monthsBetween) {
    if (!startDate || typeof monthsBetween !== "function") return 0;
    const rate = Number(monthlyAccrual) || 0;
    return Math.round(monthsBetween(startDate, asOfDate) * rate * 10) / 10;
  }

  function takenDays(employeeId, leaveRequests) {
    return (Array.isArray(leaveRequests) ? leaveRequests : [])
      .filter((leave) => leave && leave.emp == employeeId
        && leave.type === "Congé annuel" && leave.st === "Approuvé")
      .reduce((total, leave) => total + (Number(leave.j) || 0), 0);
  }

  function calculateLeaveBalance(employee, leaveRequests, monthlyAccrual, asOfDate, monthsBetween) {
    const person = employee || {};
    const accrued = accruedDays(person.emb, asOfDate, monthlyAccrual, monthsBetween);
    const taken = takenDays(person.id, leaveRequests);
    return { accrued, taken, balance: Math.round((accrued - taken) * 10) / 10 };
  }

  global.sibCalculateLeaveBalance = calculateLeaveBalance;
})(window);
