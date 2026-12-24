import type { ReactNode } from "react";

export function TraceEmpty({ children }: { children: ReactNode }) {
  return <div className="panel p-4 text-center text-xs text-muted-foreground">{children}</div>;
}
