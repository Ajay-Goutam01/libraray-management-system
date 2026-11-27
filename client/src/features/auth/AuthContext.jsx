import { createContext, useContext, useEffect, useState, useRef } from "react";
import {
  api,
  getCsrf,
  setSessionExpiredHandler,
  signOut,
} from "../../lib/api";
import { queryClient } from "../../lib/queryClient";
const AuthContext = createContext(null);
export function AuthProvider({ children }) {
  const operation = useRef(0);
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(null);
  const clear = () => {
    operation.current++;
    queryClient.cancelQueries();
    queryClient.clear();
    setUser(null);
    setLoading(false);
    setError(null);
  };
  const restore = async () => {
    const current = ++operation.current;
    setLoading(true);
    setError(null);
    try {
      const result = await api.get('/auth/me', {skipSessionEvent:true});
      if (operation.current === current) setUser(result.data.data.user);
    } catch (e) {
      if (operation.current === current) {
        if (e.response?.status !== 401) setError(e);
        setUser(null);
      }
    } finally {
      if (operation.current === current) setLoading(false);
    }
  };
  useEffect(() => {
    setSessionExpiredHandler(clear);
    restore();
    return () => setSessionExpiredHandler(() => {});
  }, []);
  const login = async (portal, values) => {
    operation.current++;
    await getCsrf(true);
    const r = await api.post(
      `/auth/${portal === "staff" ? "admin" : "student"}/login`,
      values,
      { skipRefresh: true },
    );
    queryClient.clear();
    setError(null);
    setLoading(false);
    setUser(r.data.data.user);
    await getCsrf(true);
    return r.data.data.user;
  };
  const logout = async () => {
    await signOut();
    clear();
  };
  return (
    <AuthContext.Provider
      value={{ user, loading, error, restore, login, logout, clear }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export const useAuth = () => useContext(AuthContext);
