"use client";

import { Menu } from "lucide-react";
import Link from "next/link";

import { AccountMenu } from "@/shared/components/layout/AccountMenu";
import { BrandMark } from "@/shared/components/layout/BrandMark";
import { Button } from "@/shared/components/ui/button";
import { useSidebar } from "@/shared/components/ui/sidebar";

// The only mobile chrome: opens the same sidebar rendered as a sheet.
export function MobileTopBar() {
  const { toggleSidebar } = useSidebar();

  return (
    <div className="sticky top-0 z-30 flex items-center gap-2 border-b-[1.5px] border-ink bg-band px-3 py-2 md:hidden">
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={toggleSidebar}
        aria-label="Open navigation"
        className="size-8 shrink-0 border-ink/20 bg-paper hover:border-ink hover:bg-primary hover:text-primary-foreground"
      >
        <Menu aria-hidden="true" />
      </Button>
      <Link
        href="/"
        aria-label="Code Compass — Judge"
        className="flex min-w-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <BrandMark />
      </Link>
      <div className="ml-auto">
        <AccountMenu />
      </div>
    </div>
  );
}
