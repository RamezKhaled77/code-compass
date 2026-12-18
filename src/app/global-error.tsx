"use client";

import { useEffect } from "react";

import { ErrorFallback } from "@/shared/components/error/ErrorFallback";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error("Global error boundary caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <ErrorFallback onReset={reset} />
      </body>
    </html>
  );
}
