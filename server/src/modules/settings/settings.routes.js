import { Router } from "express";
import { requirePermissions } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { apiResponse } from "../../utils/ApiResponse.js";
import { getSettings, updateSettings } from "./settings.service.js";
import { settingsSchema } from "./settings.validation.js";
const r = Router();
r.get(
  "/",
  requirePermissions("VIEW_REPORTS"),
  asyncHandler(async (_q, s) => s.json(apiResponse(await getSettings()))),
);
r.patch(
  "/",
  requirePermissions("MANAGE_SETTINGS"),
  validate({ body: settingsSchema }),
  asyncHandler(async (q, s) =>
    s.json(apiResponse(await updateSettings(q.body, q.user.id))),
  ),
);
export default r;
