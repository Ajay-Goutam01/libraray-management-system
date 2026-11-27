import { it, expect, vi, beforeEach } from "vitest";
let axios, adapter, client;
const response = (config, data, status = 200) => ({
  config,
  data,
  status,
  statusText: "",
  headers: {},
});
beforeEach(async () => {
  vi.resetModules();
  axios = (await import("axios")).default;
  adapter = vi.fn();
  axios.defaults.adapter = adapter;
  client = await import("../src/lib/api");
});
function fail(config, status, code) {
  return Promise.reject(
    new axios.AxiosError(
      "Request failed",
      "ERR_BAD_REQUEST",
      config,
      null,
      response(config, { success: false, message: "Rejected", code }, status),
    ),
  );
}
it("serializes concurrent refreshes and retries each original request only once", async () => {
  let refreshed = false;
  adapter.mockImplementation(async (config) => {
    if (config.url === "/auth/csrf")
      return response(config, { data: { csrfToken: "signed-csrf" } });
    if (config.url === "/auth/refresh") {
      await new Promise((resolve) => setTimeout(resolve, 10));
      refreshed = true;
      return response(config, { data: {} });
    }
    if (!refreshed) return fail(config, 401, "TOKEN_EXPIRED");
    return response(config, { data: { ok: true } });
  });
  const result = await Promise.all([
    client.read("/books"),
    client.read("/students"),
  ]);
  expect(result).toEqual([{ ok: true }, { ok: true }]);
  expect(
    adapter.mock.calls.filter(([c]) => c.url === "/auth/refresh"),
  ).toHaveLength(1);
});
it("adds CSRF headers and keeps credentials in cookies", async () => {
  adapter.mockImplementation(async (c) =>
    response(c, {
      data:
        c.url === "/auth/csrf" ? { csrfToken: "signed-csrf" } : { id: "new" },
    }),
  );
  await client.write("post", "/categories", { name: "Test" });
  const request = adapter.mock.calls.find(([c]) => c.url === "/categories")[0];
  expect(request.headers.get("X-CSRF-Token")).toBe("signed-csrf");
  expect(request.withCredentials).toBe(true);
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
});
it.each([
  [401, "INVALID_CREDENTIALS", "/auth/admin/login"],
  [401, "SESSION_REVOKED", "/books"],
  [403, "FORBIDDEN", "/settings"],
  [400, "VALIDATION_ERROR", "/students"],
  [429, "RATE_LIMIT_EXCEEDED", "/books"],
])("does not refresh for %s %s", async (status, code, url) => {
  adapter.mockImplementation((c) => fail(c, status, code));
  await expect(client.read(url)).rejects.toBeDefined();
  expect(adapter.mock.calls.some(([c]) => c.url === "/auth/refresh")).toBe(
    false,
  );
});
it("stops after a failed refresh and reports a revoked session", async () => {
  const expired = vi.fn();
  client.setSessionExpiredHandler(expired);
  adapter.mockImplementation((c) =>
    c.url === "/auth/csrf"
      ? Promise.resolve(response(c, { data: { csrfToken: "csrf" } }))
      : fail(
          c,
          401,
          c.url === "/auth/refresh" ? "SESSION_REVOKED" : "TOKEN_EXPIRED",
        ),
  );
  await expect(client.read("/books")).rejects.toBeDefined();
  expect(expired).toHaveBeenCalledOnce();
  expect(
    adapter.mock.calls.filter(([c]) => c.url === "/auth/refresh"),
  ).toHaveLength(1);
});

it('revokes logout even when the access cookie expired',async()=>{let refreshed=false;adapter.mockImplementation(async c=>{if(c.url==='/auth/csrf')return response(c,{data:{csrfToken:'csrf'}});if(c.url==='/auth/refresh'){refreshed=true;return response(c,{data:{}});}if(!refreshed)return fail(c,401,'UNAUTHENTICATED');return response(c,{data:{}});});await client.signOut();expect(adapter.mock.calls.filter(([c])=>c.url==='/auth/logout')).toHaveLength(2);expect(adapter.mock.calls.filter(([c])=>c.url==='/auth/refresh')).toHaveLength(1);});
it('renews a stale CSRF token once without rotating authentication',async()=>{let csrfCount=0;adapter.mockImplementation(async c=>{if(c.url==='/auth/csrf')return response(c,{data:{csrfToken:`csrf-${++csrfCount}`}});if(c.headers.get('X-CSRF-Token')==='csrf-1')return fail(c,403,'CSRF_INVALID');return response(c,{data:{ok:true}});});expect(await client.write('patch','/me/notifications/read-all',{})).toEqual({ok:true});expect(csrfCount).toBe(2);expect(adapter.mock.calls.some(([c])=>c.url==='/auth/refresh')).toBe(false);});
