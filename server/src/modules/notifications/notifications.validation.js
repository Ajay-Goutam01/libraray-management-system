import { z } from "zod";
import { paginationFields } from "../../utils/analytics.js";
export const notificationQuery = z
  .object({
    ...paginationFields,
    isRead: z.enum(["true", "false"]).optional(),
    type: z
      .enum([
        "BOOK_ISSUED",
        "BOOK_RETURNED",
        "DUE_SOON",
        "OVERDUE",
        "FINE_CREATED",
        "FINE_PAID",
        "RESERVATION_READY",
        "GENERAL",
      ])
      .optional(),
  })
  .strict();
export const notificationId = z.object({ id: z.string().uuid() });
