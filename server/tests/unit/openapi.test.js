import { it, expect } from "vitest";
import { openapi, operations } from "../../src/config/openapi.js";
it("documents all new authenticated routes and CSRF on mutations", () => {
  expect(operations.length).toBeGreaterThanOrEqual(76);
  expect(openapi.paths["/api/v1/me/dashboard"].get.security).toEqual([
    { accessCookie: [] },
  ]);
  expect(openapi.paths["/api/v1/settings"].patch.parameters).toContainEqual(
    expect.objectContaining({ name: "X-CSRF-Token", required: true }),
  );
  expect(openapi.paths["/api/v1/reports/fines"].get.parameters).toContainEqual(
    expect.objectContaining({
      name: "limit",
      schema: expect.objectContaining({ maximum: 100 }),
    }),
  );
  for (const [route, schema] of Object.entries({
    history: "PersonalLoanHistory",
    fines: "PersonalFine",
    payments: "PersonalPayment",
  })) {
    const response = openapi.paths[`/api/v1/me/${route}`].get.responses["200"];
    const data = response.content["application/json"].schema.properties.data;
    expect(data.properties.items.items.$ref).toBe(`#/components/schemas/${schema}`);
  }
});
it("excludes secret fields from response model schemas", () => {
  expect(JSON.stringify(openapi.components.schemas)).not.toMatch(
    /passwordHash|refreshTokenHash|previousTokenHash/,
  );
});
