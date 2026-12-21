/* SIB Gestion — calcul pur des retenues de remboursement d'avances sur salaire. */
(function (global) {
  "use strict";
  global.sibCalculateAdvanceRepayments = function sibCalculateAdvanceRepayments(advances, employeeId) {
    if (!Array.isArray(advances)) return [];
    return advances
      .filter((advance) => advance
        && String(advance.emp) === String(employeeId)
        && advance.status !== "Suspendue"
        && (+advance.amount || 0) > (+advance.repaid || 0))
      .map((advance) => ({
        id: advance.id,
        amount: Math.min(
          Math.max(0, +advance.monthly || 0),
          (+advance.amount || 0) - (+advance.repaid || 0)
        )
      }))
      .filter((repayment) => repayment.amount > 0);
  };
})(window);
