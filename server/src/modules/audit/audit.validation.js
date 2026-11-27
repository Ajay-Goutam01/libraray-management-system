import { z } from "zod";
import {
  paginationFields,
  rangeFields,
  rangeValid,
} from "../../utils/analytics.js";
export const auditQuery = z
  .object({
    ...paginationFields,
    ...rangeFields,
    actorId: z.string().uuid().optional(),
    action: z.string().max(150).optional(),
    entityType: z.string().max(100).optional(),
  })
  .strict()
  .refine(rangeValid, "Date range must be ordered and no longer than 366 days");
