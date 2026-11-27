// Explicit projections mirror service selections; database models alone are not API contracts.
export function refineResponseContracts(s, operations) {
  const obj = (properties) => ({ type: "object", properties }),
    arr = (items) => ({ type: "array", items }),
    ref = (name) => ({ $ref: `#/components/schemas/${name}` }),
    str = { type: "string" },
    num = { type: "integer" };
  const pick = (name, keys) =>
    obj(
      Object.fromEntries(
        keys.split(" ").map((k) => [k, s[name].properties[k]]),
      ),
    );
  s.AuthUser = pick("User", "id name email role status mustChangePassword");
  s.OwnNotification = pick(
    "Notification",
    "id title message type isRead createdAt",
  );
  s.StudentProfileSummary = {
    ...pick(
      "StudentProfile",
      "id enrollmentNumber department course semester academicYear phone admissionDate",
    ),
    properties: {
      ...pick(
        "StudentProfile",
        "id enrollmentNumber department course semester academicYear phone admissionDate",
      ).properties,
      user: pick("User", "id name email status mustChangePassword"),
    },
  };
  const copyBook = (book) => obj({ accessionNumber: str, book });
  const loanBase = {
    ...s.Loan.properties,
    student: obj({
      id: str,
      enrollmentNumber: str,
      user: pick("User", "id name status mustChangePassword"),
    }),
    bookCopy: obj({
      ...s.BookCopy.properties,
      book: pick("Book", "id title author isArchived"),
    }),
  };
  s.LoanMutation = obj(loanBase);
  s.LoanRead = obj({ ...loanBase, estimatedFine: str, overdueDays: num });
  s.LoanList = obj({
    ...s.LoanRead.properties,
    daysRemaining: num,
    renewalEligible: { type: "boolean" },
  });
  s.CurrentDashboardLoan = obj({
    ...pick("Loan", "id issuedAt dueDate status renewalCount fineRatePerDay")
      .properties,
    bookCopy: copyBook(pick("Book", "id title author")),
    overdueDays: num,
    daysRemaining: num,
    estimatedFine: str,
  });
  s.RecentStudentLoan = obj({
    ...pick("Loan", "id status issuedAt returnedAt dueDate").properties,
    bookCopy: obj({ book: pick("Book", "id title") }),
  });
  s.RecentStaffLoan = obj({
    ...pick("Loan", "id status issuedAt dueDate returnedAt").properties,
    student: obj({ enrollmentNumber: str, user: obj({ name: str }) }),
    bookCopy: copyBook(obj({ title: str })),
  });
  s.StudentDashboard.properties.profile = ref("StudentProfileSummary");
  s.StudentDashboard.properties.currentLoans = arr(ref("CurrentDashboardLoan"));
  s.StudentDashboard.properties.recentHistory = arr(ref("RecentStudentLoan"));
  s.StudentDashboard.properties.notifications.properties.recent = arr(
    ref("OwnNotification"),
  );
  s.AdminDashboard.properties.recentTransactions = arr(ref("RecentStaffLoan"));
  const reportStudent = obj({
    ...pick("StudentProfile", "id enrollmentNumber department semester")
      .properties,
    user: pick("User", "id name email status"),
  });
  s.ReportLoan = obj({
    ...pick(
      "Loan",
      "id status issuedAt dueDate returnedAt renewalCount fineRatePerDay",
    ).properties,
    student: reportStudent,
    bookCopy: obj({
      id: str,
      accessionNumber: str,
      book: pick("Book", "id title author categoryId"),
    }),
    overdueDays: num,
    estimatedFine: str,
  });
  s.ReportFine = obj({
    ...pick(
      "Fine",
      "id loanId amount paidAmount waivedAmount status createdAt paidAt",
    ).properties,
    student: obj({
      enrollmentNumber: str,
      department: str,
      user: pick("User", "id name email status"),
    }),
  });
  s.ReportInventory = obj({
    ...pick(
      "BookCopy",
      "id accessionNumber barcode status condition acquiredAt createdAt",
    ).properties,
    book: pick("Book", "id title author categoryId shelfLocation"),
  });
  s.ReportStudent = obj({
    ...pick(
      "StudentProfile",
      "id enrollmentNumber department course semester academicYear admissionDate",
    ).properties,
    user: pick("User", "id name email status"),
  });
  for (const op of operations) {
    if (op.path.endsWith("/login")) op.data.properties.user = ref("AuthUser");
    if (op.path === "/api/v1/me/notifications")
      op.data.properties.items = arr(ref("OwnNotification"));
    if (op.path.startsWith("/api/v1/loans")) {
      if (op.method === "post") op.data = ref("LoanMutation");
      else if (op.path.endsWith("/{id}")) op.data = ref("LoanRead");
      else op.data.properties.items = arr(ref("LoanList"));
    }
    if (
      [
        "/api/v1/me/loans",
        "/api/v1/students/{id}/loans",
      ].includes(op.path)
    )
      op.data.properties.items = arr(ref("LoanList"));
    if (op.path.startsWith("/api/v1/reports/")) {
      const kind = op.path.split("/").at(-1);
      op.data.properties.items = arr(
        ref(
          {
            loans: "ReportLoan",
            overdue: "ReportLoan",
            fines: "ReportFine",
            inventory: "ReportInventory",
            students: "ReportStudent",
          }[kind],
        ),
      );
      op.data.properties.summary = obj({
        total: num,
        ...(kind === "fines"
          ? s.FineTotals.properties
          : kind === "students"
            ? {
                byDepartment: arr(obj({ department: str, count: num })),
                departmentGroupsLimitedTo: num,
              }
            : { byStatus: arr(obj({ status: str, count: num })) }),
      });
    }
    if (op.path === "/api/v1/books" && op.method === "get")
      op.description +=
        " List category contains only id/name; detail category includes all Category fields.";
    if (op.path === "/api/v1/inventory/copies/{id}" && op.method === "patch")
      op.body.properties.barcode.minLength = 1;
  }
}
