import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { adminRequest } from "./adminApi";

type AdminInfo = { email: string };
type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type SessionResponse = { admin: AdminInfo; csrfToken: string };

type AdminAuthValue = {
  status: AuthStatus;
  admin: AdminInfo | null;
  csrfToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [admin, setAdmin] = useState<AdminInfo | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await adminRequest<SessionResponse>("/api/admin/auth/me");
      setAdmin(data.admin);
      setCsrfToken(data.csrfToken);
      setStatus("authenticated");
    } catch {
      setAdmin(null);
      setCsrfToken(null);
      setStatus("unauthenticated");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await adminRequest<SessionResponse>("/api/admin/auth/login", {
      method: "POST",
      body: { email, password },
    });
    setAdmin(data.admin);
    setCsrfToken(data.csrfToken);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    if (csrfToken) {
      try {
        await adminRequest<void>("/api/admin/auth/logout", { method: "POST", csrfToken });
      } catch {
        // The session may already be expired; clear local state regardless.
      }
    }
    setAdmin(null);
    setCsrfToken(null);
    setStatus("unauthenticated");
  }, [csrfToken]);

  const value = useMemo(
    () => ({ status, admin, csrfToken, login, logout, refresh }),
    [status, admin, csrfToken, login, logout, refresh]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthValue {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return context;
}
