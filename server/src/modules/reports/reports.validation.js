import { z } from "zod";
import {
  rangeFields,
  rangeValid,
  paginationFields,
} from "../../utils/analytics.js";
export const reportQuery = z
  .object({
    ...paginationFields,
    ...rangeFields,
    department: z.string().trim().max(150).optional(),
    semester: z.coerce.number().int().min(1).max(20).optional(),
    categoryId: z.string().uuid().optional(),
    search: z.string().trim().max(200).optional(),
    loanStatus: z.enum(["ACTIVE", "RETURNED", "LOST"]).optional(),
    fineStatus: z
      .enum(["UNPAID", "PARTIALLY_PAID", "PAID", "WAIVED"])
      .optional(),
    inventoryStatus: z
      .enum([
        "AVAILABLE",
        "BORROWED",
        "RESERVED",
        "LOST",
        "DAMAGED",
        "MAINTENANCE",
        "WITHDRAWN",
      ])
      .optional(),
    studentStatus: z.enum(["ACTIVE", "SUSPENDED", "INACTIVE"]).optional(),
    format: z.enum(["json", "csv"]).default("json"),
  })
  .strict()
  .refine(rangeValid, "Date range must be ordered and no longer than 366 days");
