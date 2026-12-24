"use client";

import { FilePlus2, Loader2, LogIn, LogOut, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { AccountBadges } from "@/features/community";
import { ACCOUNT_MENU_COPY } from "@/shared/components/layout/constants";
import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useSession } from "@/shared/hooks/use-session";
import { showError } from "@/shared/lib/notifications";
import { cn } from "@/shared/utils";

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { user, status, logout } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      showError(ACCOUNT_MENU_COPY.logoutErrorTitle, ACCOUNT_MENU_COPY.logoutErrorDescription);
    } finally {
      router.refresh();
      setLoggingOut(false);
    }
  };

  if (status === "loading") {
    return (
      <Skeleton
        role="status"
        aria-label={ACCOUNT_MENU_COPY.loading}
        className={cn("border border-ink/10 bg-paper", compact ? "size-8" : "h-8 w-20")}
      />
    );
  }

  if (status === "anonymous" || !user) {
    return (
      <Button
        asChild
        size="sm"
        variant="outline"
        className={cn("gap-1.5", compact ? "size-8 min-w-0 px-0" : "min-w-20")}
      >
        <Link href="/login" aria-label={compact ? ACCOUNT_MENU_COPY.signIn : undefined}>
          <LogIn aria-hidden="true" />
          {!compact && ACCOUNT_MENU_COPY.signIn}
        </Link>
      </Button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="sm"
          variant="outline"
          className={cn("h-8 gap-2", compact ? "size-8 justify-center px-0" : "px-2")}
          aria-label={`Account menu for ${user.username}`}
        >
          <Avatar className="size-5 border border-ink">
            <AvatarFallback className="bg-primary font-display text-[10px] font-bold text-primary-foreground">
              {user.username.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {!compact && (
            <span className="hidden max-w-28 truncate min-[420px]:inline">{user.username}</span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-52 border-[1.5px] border-ink bg-paper shadow-hard-sm"
      >
        <DropdownMenuLabel className="flex flex-col gap-0.5 px-2 py-2">
          <span className="text-xs font-normal text-muted-foreground">
            {ACCOUNT_MENU_COPY.signedInAs}
          </span>
          <span className="truncate font-display text-sm font-bold">{user.username}</span>
          <AccountBadges key={user.id} />
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="bg-ink/15" />
        <DropdownMenuItem asChild className="min-h-9 cursor-pointer">
          <Link href="/judge">
            <User aria-hidden="true" />
            {ACCOUNT_MENU_COPY.judge}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-9 cursor-pointer">
          <Link href="/problems">
            <FilePlus2 aria-hidden="true" />
            {ACCOUNT_MENU_COPY.myProblems}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-ink/15" />
        <DropdownMenuItem
          disabled={loggingOut}
          className="min-h-9 cursor-pointer"
          onSelect={() => {
            void handleLogout();
          }}
        >
          {loggingOut ? (
            <Loader2 aria-hidden="true" className="animate-spin" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          {loggingOut ? ACCOUNT_MENU_COPY.loggingOut : ACCOUNT_MENU_COPY.logout}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
