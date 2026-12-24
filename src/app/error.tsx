"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { ErrorFallback } from "@/shared/components/error/ErrorFallback";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  useEffect(() => {
    console.error("Error boundary caught:", error);
  }, [error]);

  return (
    <ErrorFallback
      onReset={() => {
        router.refresh();
        reset();
      }}
    />
  );
}
