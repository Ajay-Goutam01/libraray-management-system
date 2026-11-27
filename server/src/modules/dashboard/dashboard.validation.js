import { z } from "zod";
import { rangeFields, rangeValid } from "../../utils/analytics.js";
export const dashboardQuery = z
  .object({
    ...rangeFields,
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict()
  .refine(rangeValid, "Date range must be ordered and no longer than 366 days");
