import { z } from "zod";
const money = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/);
export const settingsSchema = z
  .object({
    maxBorrowLimit: z.number().int().min(1).max(100),
    loanDurationDays: z.number().int().min(1).max(365),
    finePerDay: money,
    maxRenewals: z.number().int().min(0).max(20),
    renewalDurationDays: z.number().int().min(1).max(365),
    blockOnUnpaidFines: z.boolean(),
    maxOutstandingFine: money,
    blockOnOverdueLoans: z.boolean(),
    reservationExpiryHours: z.number().int().min(1).max(720),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "At least one setting required");
