import { ClientOnly } from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const MonacoEditor = lazy(() => import("./MonacoEditor"));

function Skeleton() {
  return (
    <div className="flex h-full items-center justify-center bg-muted font-mono text-xs text-muted-foreground">
      loading editor…
    </div>
  );
}

export function CodeEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="h-full overflow-hidden">
      <ClientOnly fallback={<Skeleton />}>
        <Suspense fallback={<Skeleton />}>
          <MonacoEditor value={value} onChange={onChange} />
        </Suspense>
      </ClientOnly>
    </div>
  );
}
