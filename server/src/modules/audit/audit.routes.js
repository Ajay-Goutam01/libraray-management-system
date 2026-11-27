import { Router } from "express";
import { requirePermissions } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { apiResponse } from "../../utils/ApiResponse.js";
import { idSchema } from "../loans/loans.validation.js";
import { auditQuery } from "./audit.validation.js";
import * as service from "./audit.service.js";
const r = Router();
r.use(requirePermissions("VIEW_AUDIT_LOGS"));
r.get(
  "/",
  validate({ query: auditQuery }),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.list(q.validated.query))),
  ),
);
r.get(
  "/:id",
  validate({ params: idSchema }),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await service.get(q.params.id))),
  ),
);
export default r;
