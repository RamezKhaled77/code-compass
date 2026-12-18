import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/shared/utils";

type AuthLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

export function AuthLink({ href, children, className }: AuthLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "relative -mx-1 -my-1 inline-block rounded-sm px-1 py-1 font-semibold text-foreground transition-colors duration-200 ease-out after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-primary after:transition-transform after:duration-200 after:ease-out after:content-[''] hover:text-primary hover:after:scale-x-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:after:scale-x-100 motion-reduce:transition-none motion-reduce:after:transition-none",
        className,
      )}
    >
      {children}
    </Link>
  );
}
