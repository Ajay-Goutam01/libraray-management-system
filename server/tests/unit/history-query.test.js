import { it, expect, vi } from "vitest";
import { libraryValidation } from "../../src/middleware/libraryValidation.js";
import { fineQuery } from "../../src/modules/fines/fines.validation.js";
import { querySchema } from "../../src/modules/loans/loans.validation.js";
it("leaves staff circulation filters to their route-specific validators", () => {
  for (const [path, query, schema] of [
    ["loans", { status: "RETURNED", issuedFrom: "2026-01-01" }, querySchema],
    ["fines", { status: "UNPAID" }, fineQuery],
  ]) {
    const req = {
      baseUrl: "/api/v1/students",
      path: `/00000000-0000-4000-8000-000000000001/${path}`,
      query,
    };
    const next = vi.fn();
    libraryValidation(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(schema.safeParse(req.query).success).toBe(true);
  }
});
