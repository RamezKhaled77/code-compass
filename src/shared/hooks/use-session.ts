"use client";

import { createContext, useContext } from "react";

import type { AuthSessionContextValue } from "@/shared/types/auth";

export const AuthSessionContext = createContext<AuthSessionContextValue | null>(null);

export function useSession(): AuthSessionContextValue {
  const session = useContext(AuthSessionContext);
  if (!session) {
    throw new Error("useSession must be used within an AuthProvider.");
  }
  return session;
}
