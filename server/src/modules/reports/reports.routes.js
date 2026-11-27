import { Router } from "express";
import { requirePermissions } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { apiResponse } from "../../utils/ApiResponse.js";
import { reportQuery } from "./reports.validation.js";
import { report, toCsv } from "./reports.service.js";
const r = Router();
r.use(requirePermissions("VIEW_REPORTS"));
for (const kind of ["loans", "overdue", "fines", "inventory", "students"])
  r.get(
    "/" + kind,
    validate({ query: reportQuery }),
    asyncHandler(async (q, s) => {
      const result = await report(kind, q.validated.query);
      if (q.validated.query.format === "csv")
        return s
          .type("text/csv")
          .attachment(`${kind}.csv`)
          .send(toCsv(result.items));
      s.json(apiResponse(result));
    }),
  );
export default r;
