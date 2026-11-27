/* global __ENV */
import http from "k6/http";
import { check, sleep } from "k6";
// Point only at an isolated performance environment. Obtain a staff cookie securely first.
export const options = {
  vus: 5,
  duration: "30s",
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
  },
};
export default function () {
  if (__ENV.ALLOW_LOAD_TEST !== "true" || !__ENV.BASE_URL)
    throw new Error("Set ALLOW_LOAD_TEST=true and a dedicated BASE_URL");
  const base = __ENV.BASE_URL;
  const headers = __ENV.ACCESS_COOKIE
    ? { Cookie: `library_access=${__ENV.ACCESS_COOKIE}` }
    : {};
  const path = __ENV.ACCESS_COOKIE ? "/api/v1/books?limit=20" : "/health";
  check(http.get(base + path, { headers }), {
    "HTTP 200": (r) => r.status === 200,
  });
  sleep(1);
}
