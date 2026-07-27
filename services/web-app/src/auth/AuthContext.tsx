import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { login as loginRequest, register as registerRequest } from "../api/authApi";
import { clearStoredToken, getStoredToken, storeToken } from "../api/client";

interface JwtPayload {
  sub?: string;
  roles?: string[];
  exp?: number;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  username: string | null;
  roles: string[];
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function decodeJwt(token: string): JwtPayload {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json);
  } catch {
    return {};
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getStoredToken());

  const payload = useMemo(() => (token ? decodeJwt(token) : null), [token]);

  async function login(username: string, password: string) {
    const response = await loginRequest(username, password);
    storeToken(response.accessToken);
    setToken(response.accessToken);
  }

  async function register(username: string, password: string) {
    await registerRequest(username, password);
    await login(username, password);
  }

  function logout() {
    clearStoredToken();
    setToken(null);
  }

  const roles = payload?.roles ?? [];

  const value: AuthContextValue = {
    isAuthenticated: !!token,
    username: payload?.sub ?? null,
    roles,
    isAdmin: roles.includes("ROLE_ADMIN"),
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
