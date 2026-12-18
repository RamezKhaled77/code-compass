"use client";

import { PanelLeft, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { activeBackgroundTransition } from "@/shared/components/animation/variants";
import { AccountMenu } from "@/shared/components/layout/AccountMenu";
import { BrandMark } from "@/shared/components/layout/BrandMark";
import { APP_NAV_GROUPS, isNavItemActive } from "@/shared/components/layout/navigation";
import { Button } from "@/shared/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/shared/components/ui/sidebar";
import { cn } from "@/shared/utils";

function SidebarToggle() {
  const { isMobile, state, toggleSidebar } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      onClick={toggleSidebar}
      aria-label={isMobile ? "Close navigation" : collapsed ? "Expand sidebar" : "Collapse sidebar"}
      className="size-7 shrink-0 border-ink/20 bg-paper hover:border-ink hover:bg-primary hover:text-primary-foreground lg:size-7"
    >
      {isMobile ? (
        <X aria-hidden="true" />
      ) : (
        <PanelLeft
          aria-hidden="true"
          className={cn("transition-transform duration-200", collapsed && "rotate-180")}
        />
      )}
    </Button>
  );
}

// App navigation built on the shadcn sidebar primitive, restyled for the
// cream-paper / ink-outline / hard-shadow world.
export function AppSidebar() {
  const pathname = usePathname();
  const { state } = useSidebar();
  const reduceMotion = useReducedMotion();
  const collapsed = state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r-[1.5px] border-ink">
      <SidebarHeader className="p-1.5">
        <div className="flex items-center gap-1 group-data-[collapsible=icon]:flex-col">
          <Link
            href="/"
            aria-label="Code Compass — Judge"
            className="flex min-w-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <BrandMark size="md" textClassName="group-data-[collapsible=icon]:hidden" />
          </Link>
          <div className="ml-auto group-data-[collapsible=icon]:ml-0">
            <SidebarToggle />
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className="gap-1">
        {APP_NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="p-2">
            <SidebarGroupLabel className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {group.items.map((item) => {
                  const active = isNavItemActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.href}>
                      {active ? (
                        reduceMotion ? (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-md border-[1.5px] border-ink bg-primary shadow-hard-sm"
                          />
                        ) : (
                          <motion.span
                            aria-hidden="true"
                            layoutId="app-sidebar-active"
                            transition={activeBackgroundTransition}
                            className="pointer-events-none absolute inset-0 rounded-md border-[1.5px] border-ink bg-primary shadow-hard-sm"
                          />
                        )
                      ) : null}
                      <SidebarMenuButton
                        asChild
                        isActive={active}
                        size="lg"
                        tooltip={item.label}
                        className={cn(
                          "group/menu-button relative z-10 border-[1.5px] border-transparent font-display",
                          "transition-[width,height,padding,background-color,border-color,color] duration-200 ease-out",
                          "hover:border-ink/20 hover:bg-paper",
                          "data-[active=true]:border-transparent data-[active=true]:bg-transparent",
                          "data-[active=true]:font-bold data-[active=true]:text-primary-foreground",
                          "data-[active=true]:shadow-none data-[active=true]:hover:border-transparent",
                          "group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:!p-0",
                        )}
                      >
                        <Link href={item.href}>
                          <Icon
                            aria-hidden="true"
                            className="transition-transform duration-200 group-hover/menu-button:translate-x-0.5 motion-reduce:transition-none"
                          />
                          <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t-[1.5px] border-ink/15 p-1.5 group-data-[collapsible=icon]:items-center">
        <AccountMenu compact={collapsed} />
      </SidebarFooter>
      <SidebarRail className="hover:after:bg-primary" />
    </Sidebar>
  );
}
