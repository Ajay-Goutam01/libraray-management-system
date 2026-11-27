export function loanStatus(loan) {
  if (loan.status !== "ACTIVE") return loan.status;
  if (loan.overdueDays > 0) return "OVERDUE";
  if (loan.daysRemaining === 0) return "DUE_TODAY";
  if (loan.daysRemaining <= 7) return "DUE_SOON";
  return "ACTIVE";
}

export function dueText(loan) {
  if (loan.overdueDays > 0)
    return `${loan.overdueDays} day${loan.overdueDays === 1 ? "" : "s"} overdue`;
  if (loan.daysRemaining === 0) return "Due today";
  return `${loan.daysRemaining} day${loan.daysRemaining === 1 ? "" : "s"} left`;
}
