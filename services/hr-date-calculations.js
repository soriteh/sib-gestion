/* SIB Gestion — calculs de dates indépendants du module RH. */
(function (global) {
  "use strict";

  global.sibWorkingDays = function sibWorkingDays(start, end, includeSaturday, toDateKey) {
    if (typeof toDateKey !== "function" || !start || !end) return 0;
    let count = 0;
    for (let day = new Date(start + "T12:00"); toDateKey(day) <= end; day.setDate(day.getDate() + 1)) {
      const weekday = day.getDay();
      if (weekday === 0 || (weekday === 6 && !includeSaturday)) continue;
      count++;
    }
    return count;
  };

  global.sibMonthsBetween = function sibMonthsBetween(start, endDate) {
    const startDate = new Date(start + "T12:00");
    let months = (endDate.getFullYear() - startDate.getFullYear()) * 12
      + endDate.getMonth() - startDate.getMonth();
    if (endDate.getDate() < startDate.getDate()) months--;
    return Math.max(0, months);
  };
})(window);
