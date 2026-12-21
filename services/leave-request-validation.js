/* SIB Gestion — validation pure d'une demande de congé avant affichage. */
(function (global) {
  "use strict";

  function validateLeaveRequest(input) {
    const data = input || {};
    const startDate = data.startDate;
    const endDate = data.endDate;
    if (!data.employeeId || !startDate || !endDate) return { status: "incomplete" };
    if (endDate < startDate) return { status: "invalid-date" };

    const days = typeof data.workingDays === "function"
      ? Number(data.workingDays(startDate, endDate, !!data.includeSaturday)) || 0
      : 0;
    const requests = Array.isArray(data.requests) ? data.requests : [];
    const overlap = requests.find((leave) => leave && leave.emp == data.employeeId
      && (leave.st === "En attente" || leave.st === "Approuvé")
      && leave.d1 <= endDate && leave.d2 >= startDate);
    if (overlap) return { status: "overlap", days, overlap };
    if (days === 0) return { status: "no-working-days", days };
    const availableBalance = Number(data.availableBalance) || 0;
    if (data.type === "Congé annuel" && days > availableBalance) {
      return { status: "insufficient-balance", days, availableBalance };
    }
    return { status: "valid", days, availableBalance };
  }

  global.sibValidateLeaveRequest = validateLeaveRequest;
})(window);
