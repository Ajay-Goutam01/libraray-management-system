-- This migration is applied after the initial schema migration generated with
-- `npx prisma migrate dev --name init`. It contains PostgreSQL invariants Prisma
-- schema syntax cannot represent. Keep it in migration history; do not execute it manually.

CREATE UNIQUE INDEX "Loan_one_active_per_copy"
  ON "Loan" ("bookCopyId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "Reservation_one_active_per_student_book"
  ON "Reservation" ("studentId", "bookId")
  WHERE "status" IN ('PENDING', 'READY');

CREATE UNIQUE INDEX "Reservation_one_ready_per_allocated_copy"
  ON "Reservation" ("allocatedCopyId")
  WHERE "status" = 'READY' AND "allocatedCopyId" IS NOT NULL;

ALTER TABLE "Fine" ADD CONSTRAINT "Fine_amounts_nonnegative"
  CHECK ("amount" >= 0 AND "paidAmount" >= 0 AND "waivedAmount" >= 0);
ALTER TABLE "Fine" ADD CONSTRAINT "Fine_settlements_not_over_amount"
  CHECK ("paidAmount" + "waivedAmount" <= "amount");
ALTER TABLE "FinePayment" ADD CONSTRAINT "FinePayment_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "Loan" ADD CONSTRAINT "Loan_due_date_not_before_issued_date"
  CHECK ("dueDate" >= ("issuedAt" AT TIME ZONE 'Asia/Kolkata')::date);

CREATE UNIQUE INDEX "LibrarySettings_singleton" ON "LibrarySettings" ((true));
