import { Router } from "express";
import {
  requirePermissions,
  authorizeRoles,
} from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { apiResponse } from "../../utils/ApiResponse.js";
import { dashboardQuery } from "./dashboard.validation.js";
import * as service from "./dashboard.service.js";
const r = Router();
for (const [path, fn] of [
  ["/dashboard/admin", service.admin],
  ["/dashboard/admin/activity", service.activity],
  ["/dashboard/admin/popular-books", service.popular],
])
  r.get(
    path,
    requirePermissions("VIEW_REPORTS"),
    validate({ query: dashboardQuery }),
    asyncHandler(async (q, s) =>
      s.json(apiResponse(await fn(q.validated.query))),
    ),
  );
r.get(
  "/me/dashboard",
  authorizeRoles("STUDENT"),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.student(q.user.id))),
  ),
);
export default r;
