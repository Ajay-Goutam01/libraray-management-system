import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.PROD ? "/api/v1" : (import.meta.env.VITE_API_URL || "/api/v1"),
  withCredentials: true,
  timeout: 45000,
});
const session = axios.create({
  baseURL: api.defaults.baseURL,
  withCredentials: true,
  timeout: 45000,
});
let csrf,
  csrfFlight,
  refreshFlight,
  generation = 0;
let onSessionExpired = () => {};
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};
export async function getCsrf(force = false) {
  if (csrf && !force) return csrf;
  if (!csrfFlight)
    csrfFlight = session
      .get("/auth/csrf")
      .then((r) => {
        csrf = r.data.data.csrfToken;
        return csrf;
      })
      .finally(() => {
        csrfFlight = null;
      });
  return csrfFlight;
}
export function shouldRefresh(error) {
  const c = error.config || {};
  return (
    error.response?.status === 401 &&
    ["TOKEN_EXPIRED", "UNAUTHENTICATED"].includes(error.response?.data?.code) &&
    !c._retried &&
    !c.skipRefresh &&
    !/\/auth\/(admin\/login|student\/login|refresh|logout|change-password)/.test(
      c.url || "",
    )
  );
}
export async function refreshSession() {
  if (!refreshFlight)
    refreshFlight = (async () => {
      await session.post(
        "/auth/refresh",
        {},
        { headers: { "X-CSRF-Token": await getCsrf() } },
      );
      generation++;
    })().finally(() => {
      refreshFlight = null;
    });
  return refreshFlight;
}
api.interceptors.request.use(async (config) => {
  config._generation ??= generation;
  if (["post", "patch", "put", "delete"].includes(config.method))
    config.headers.set("X-CSRF-Token", await getCsrf());
  return config;
});
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    // Downloads still return JSON error envelopes. Decode them before auth handling.
    if (typeof Blob !== 'undefined' && error.response?.data instanceof Blob && error.response.data.type.includes('json')) {
      try { error.response.data = JSON.parse(await error.response.data.text()); } catch { /* retain generic download error */ }
    }
    const config = error.config;
    if (error.response?.status === 403 && error.response?.data?.code === 'CSRF_INVALID' && config && !config._csrfRetried) {
      config._csrfRetried = true;
      await getCsrf(true);
      return api(config);
    }
    if (shouldRefresh(error)) {
      config._retried = true;
      try {
        if (config._generation === generation) await refreshSession();
        return await api(config);
      } catch (e) {
        if (e.response?.status === 401 && !config.skipSessionEvent) onSessionExpired();
        throw e;
      }
    }
    if (
      error.response?.status === 401 &&
      !/\/login$/.test(config?.url || "") &&
      !config?.skipSessionEvent
    )
      onSessionExpired();
    throw error;
  },
);
export const read = (path, params, signal) =>
  api.get(path, { params, signal }).then((r) => r.data.data);
export const write = (method, path, data) =>
  api.request({ method, url: path, data }).then((r) => r.data.data);
export async function signOut() {
  if (refreshFlight)
    try {
      await refreshFlight;
    } catch {
      /* revoke when possible */
    }
  const revoke = () => api.post('/auth/logout', {}, {skipRefresh:true,skipSessionEvent:true});
  try { await revoke(); } catch (error) {
    if (error.response?.status !== 401) throw error;
    // An expired access cookie must not leave a usable refresh session behind.
    try { await refreshSession(); await revoke(); } catch (refreshError) {
      if (refreshError.response?.status !== 401) throw refreshError;
    }
  }
  csrf = undefined;
  generation++;
}
export function errorMessage(error) {
  if (error.response?.status === 429)
    return "Too many requests. Please wait a few minutes and try again.";
  return (
    error.response?.data?.message ||
    (error.code === "ERR_NETWORK"
      ? "Unable to reach the library server. Check your connection and retry."
      : error.message || "Something went wrong. Please try again.")
  );
}
