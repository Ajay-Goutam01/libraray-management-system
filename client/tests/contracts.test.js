import { it, expect } from "vitest";
import { schemaFor } from "../src/lib/forms";
import { cents, date, money } from "../src/lib/formatters";
import { homeFor, isAdmin, isStaff } from "../src/lib/permissions";
it("validates student required fields and semester bounds", () => {
  const schema = schemaFor("/students");
  expect(schema.safeParse({ name: "A" }).success).toBe(false);
  const data = {
    name: "Test Student",
    email: "test@example.invalid",
    enrollmentNumber: "TEST1",
    department: "Engineering",
    course: "B.Tech",
    semester: 1,
    academicYear: "2026-27",
    admissionDate: "2026-07-01",
    phone: "",
  };
  expect(schema.parse(data).phone).toBeNull();
  expect(schema.safeParse({ ...data, semester: 21 }).success).toBe(false);
});
it("aligns settings money and boolean inputs with the backend", () => {
  const schema = schemaFor("/settings", "patch");
  expect(
    schema.safeParse({ finePerDay: "5.25", blockOnUnpaidFines: true }).success,
  ).toBe(true);
  expect(schema.safeParse({ finePerDay: 5.25 }).success).toBe(false);
  expect(schema.safeParse({ maxBorrowLimit: 101 }).success).toBe(false);
});
it("never offers borrowed or reserved as a manual copy status", () => {
  const schema = schemaFor("/inventory/copies/{id}/status", "patch");
  for (const status of ["BORROWED", "RESERVED", "LOST"])
    expect(schema.safeParse({ status }).success).toBe(false);
  expect(schema.safeParse({ status: "MAINTENANCE" }).success).toBe(true);
});
it("validates payment precision and idempotency key", () => {
  const schema = schemaFor("/fines/{id}/payments");
  const data = {
    amount: "12.50",
    paymentMethod: "CASH",
    idempotencyKey: "unique-attempt-key",
  };
  expect(schema.safeParse(data).success).toBe(true);
  expect(schema.safeParse({ ...data, amount: "1.001" }).success).toBe(false);
  expect(schema.safeParse({ ...data, idempotencyKey: "short" }).success).toBe(
    false,
  );
});
it("compares monetary input using integer paise", () => {
  expect(cents("0.10") + cents("0.20")).toBe(cents("0.30"));
  expect(cents("1.001")).toBeNull();
  expect(money("1234.50")).toContain("1,234.50");
});
it("preserves date-only due dates independently of browser timezone", () => {
  expect(date("2026-11-27T00:00:00.000Z")).toContain("27");
  expect(date(null)).toBe("—");
});
it('displays timestamp calendar dates in India across UTC midnight boundaries',()=>{expect(date('2026-11-26T19:00:00.000Z')).toContain('27');});
it("routes accounts to the correct portal and mandatory password screen", () => {
  expect(homeFor({ role: "STUDENT" })).toBe("/student");
  expect(homeFor({ role: "ADMIN", mustChangePassword: true })).toBe(
    "/change-password",
  );
  expect(isStaff({ role: "LIBRARIAN" })).toBe(true);
  expect(isStaff({ role: "STUDENT" })).toBe(false);
  expect(isAdmin({ role: "LIBRARIAN" })).toBe(false);
});
