"use client";

import type { ReactNode } from "react";

import { AppSidebar } from "@/shared/components/layout/AppSidebar";
import { MobileTopBar } from "@/shared/components/layout/MobileTopBar";
import { SidebarProvider } from "@/shared/components/ui/sidebar";

// Shared frame for the judge, problem authoring, and competition surfaces.
export function AppShell({ children, defaultOpen }: { children: ReactNode; defaultOpen: boolean }) {
  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      {/* SidebarInset renders a <main>; pages already provide their own. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileTopBar />
        {children}
      </div>
    </SidebarProvider>
  );
}
