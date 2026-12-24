export type AuthUser = {
  id: number;
  username: string;
  created_at: string;
};

export type AuthSessionStatus = "loading" | "authenticated" | "anonymous";

export type AuthSessionContextValue = {
  user: AuthUser | null;
  status: AuthSessionStatus;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
};
