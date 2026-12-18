"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { authApi } from "@/services/auth";
import { AuthSessionContext } from "@/shared/hooks/use-session";
import type { AuthSessionContextValue, AuthUser } from "@/shared/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthSessionContextValue["status"]>("loading");
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      const nextUser = await authApi.me();
      if (mountedRef.current && requestId === requestIdRef.current) {
        setUser(nextUser);
        setStatus("authenticated");
      }
    } catch {
      // A 401 is the normal anonymous state; network and backend failures are non-blocking too.
      if (mountedRef.current && requestId === requestIdRef.current) {
        setUser(null);
        setStatus("anonymous");
      }
    }
  }, []);

  const logout = useCallback(async () => {
    requestIdRef.current += 1;
    // On failure, keep the authenticated state because the HttpOnly cookie may still be valid.
    await authApi.logout();
    if (mountedRef.current) {
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    return () => {
      mountedRef.current = false;
    };
  }, [refresh]);

  return (
    <AuthSessionContext.Provider value={{ user, status, refresh, logout }}>
      {children}
    </AuthSessionContext.Provider>
  );
}
