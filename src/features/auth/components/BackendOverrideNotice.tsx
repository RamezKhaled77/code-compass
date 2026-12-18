"use client";

import { Info } from "lucide-react";
import { useEffect, useState } from "react";

import { AUTH_COPY } from "@/features/auth/constants";
import { getBackendUrl } from "@/services/api";
import { Alert, AlertDescription, AlertTitle } from "@/shared/components/ui/alert";

export function BackendOverrideNotice() {
  const [backendUrl, setBackendUrl] = useState("");

  useEffect(() => {
    setBackendUrl(getBackendUrl());
  }, []);

  if (!backendUrl) return null;

  return (
    <Alert className="mb-5 border-[1.5px] border-ink bg-info text-info-foreground shadow-none">
      <Info aria-hidden="true" className="text-info-foreground" />
      <AlertTitle className="font-display text-sm font-bold leading-relaxed">
        {AUTH_COPY.backendOverride.title}
      </AlertTitle>
      <AlertDescription className="leading-relaxed text-info-foreground">
        {AUTH_COPY.backendOverride.description}
      </AlertDescription>
    </Alert>
  );
}
