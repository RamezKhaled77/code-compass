import { apiRequest } from "@/services/api";
import type { AuthUser } from "@/shared/types/auth";

type AuthResponse = {
  user: AuthUser;
};

type RegisterResponse = AuthResponse & {
  recovery_code: string;
};

export const authApi = {
  async me(): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>("/api/auth/me");
    return response.user;
  },

  async login(username: string, password: string): Promise<AuthUser> {
    const response = await apiRequest<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    return response.user;
  },

  async register(username: string, password: string): Promise<RegisterResponse> {
    return apiRequest<RegisterResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  async recover(username: string, recoveryCode: string, password: string): Promise<AuthResponse> {
    return apiRequest<AuthResponse>("/api/auth/recover", {
      method: "POST",
      body: JSON.stringify({ username, recovery_code: recoveryCode, password }),
    });
  },

  async logout(): Promise<void> {
    await apiRequest<{ ok: true }>("/api/auth/logout", { method: "POST" });
  },
};
