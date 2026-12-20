/* SIB Gestion — détection pure des périodes de congé qui se chevauchent. */
(function (global) {
  "use strict";

  global.sibFindLeaveOverlap = function sibFindLeaveOverlap(requests, employeeId, startDate, endDate) {
    if (!Array.isArray(requests) || !startDate || !endDate) return undefined;
    return requests.find((request) => request
      && request.emp == employeeId
      && (request.st === "En attente" || request.st === "Approuvé")
      && request.d1 <= endDate
      && request.d2 >= startDate);
  };
})(window);
