/* SIB Gestion — calcul pur de la retenue liée aux absences. */
(function (global) {
  "use strict";
  global.sibCalculateAbsenceDeduction = function sibCalculateAbsenceDeduction(attendanceByDate, employeeId, monthStart, monthEnd, baseSalary, workingDays) {
    const attendance = attendanceByDate && typeof attendanceByDate === "object" ? attendanceByDate : {};
    const absentDays = Object.keys(attendance).filter((date) =>
      date >= monthStart && date <= monthEnd
      && attendance[date]
      && attendance[date][employeeId]
      && attendance[date][employeeId].s === "Absent"
    ).length;
    const divisor = +workingDays || 1;
    return Math.round((+baseSalary || 0) * absentDays / divisor);
  };
})(window);
