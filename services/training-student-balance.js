/* SIB Gestion — calcul des règlements et du solde d'un apprenant. */
(function (root) {
  "use strict";
  function sibCalculateTrainingStudentBalance(student, payments) {
    var rows = Array.isArray(payments) ? payments : [];
    var studentId = student && student.id;
    var paid = rows.filter(function (payment) {
      return payment && String(payment.studentId) === String(studentId);
    }).reduce(function (sum, payment) {
      return sum + (Number(payment.amount) || 0);
    }, 0);
    var fee = Number(student && student.fee) || 0;
    return { paid: paid, due: Math.max(0, fee - paid) };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = sibCalculateTrainingStudentBalance;
  if (root) root.sibCalculateTrainingStudentBalance = sibCalculateTrainingStudentBalance;
})(typeof window !== "undefined" ? window : globalThis);
