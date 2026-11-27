import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { apiResponse } from "../../utils/ApiResponse.js";
import {
  notificationQuery,
  notificationId,
} from "./notifications.validation.js";
import * as service from "./notifications.service.js";
const r = Router();
r.get(
  "/",
  validate({ query: notificationQuery }),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.list(q.user.id, q.validated.query))),
  ),
);
r.get(
  "/unread-count",
  asyncHandler(async (q, s) =>
    s.json(apiResponse({ count: await service.unread(q.user.id) })),
  ),
);
r.patch(
  "/read-all",
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.markRead(q.user.id))),
  ),
);
r.patch(
  "/:id/read",
  validate({ params: notificationId }),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.markRead(q.user.id, q.params.id))),
  ),
);
export default r;
