import type { ReactNode } from "react";
import { cookies } from "next/headers";

import { AppShell } from "@/shared/components/layout/AppShell";

// Reading the sidebar cookie on the server prevents a width flash on reload.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return <AppShell defaultOpen={defaultOpen}>{children}</AppShell>;
}
