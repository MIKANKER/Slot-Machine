import { createContext, useContext, useMemo, useState } from "react";
import { api } from "../lib/api.js";
import { clearAuth, loadAuth, saveAuth } from "../lib/storage.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const initial = loadAuth();
  const [token, setToken] = useState(initial?.token ?? null);
  const [user, setUser] = useState(initial?.user ?? null);

  const value = useMemo(() => {
    async function login({ email, password }) {
      const res = await api.post("/api/auth/login", { email, password });
      setToken(res.data.token);
      setUser(res.data.user);
      saveAuth({ token: res.data.token, user: res.data.user });
    }

    async function register({ username, email, password }) {
      const res = await api.post("/api/auth/register", { username, email, password });
      setToken(res.data.token);
      setUser(res.data.user);
      saveAuth({ token: res.data.token, user: res.data.user });
    }

    function logout() {
      setToken(null);
      setUser(null);
      clearAuth();
    }

    return { token, user, login, register, logout, isAuthed: Boolean(token) };
  }, [token, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
