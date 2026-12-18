"use client";

import { Server } from "lucide-react";
import { useState } from "react";

import { api } from "@/features/judge/api";
import { BACKEND_SETUP_COMMANDS } from "@/features/judge/constants";
import { getBackendUrl, setBackendUrl } from "@/services/api";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/components/ui/dialog";
import { Input } from "@/shared/components/ui/input";
import { useSession } from "@/shared/hooks/use-session";
import { showError, showInfo, showSuccess } from "@/shared/lib/notifications";

export function BackendDialog({
  connected,
  onChange,
}: {
  connected: boolean;
  onChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [checking, setChecking] = useState(false);
  const { refresh } = useSession();

  const save = async () => {
    const trimmedUrl = url.trim();
    if (trimmedUrl) {
      try {
        const parsedUrl = new URL(trimmedUrl);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          throw new Error("Unsupported backend URL protocol");
        }
      } catch {
        showError(
          "Invalid backend URL",
          "Use http://localhost:8000 or leave the field blank for the proxy.",
        );
        return;
      }
    }

    setBackendUrl(trimmedUrl);
    void refresh();
    setChecking(true);
    try {
      await api.health();
      showSuccess("Backend connected");
      onChange();
      setOpen(false);
    } catch (error) {
      console.error("Backend health check failed", error);
      showError("Backend check failed", "Check the URL and server, then try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) setUrl(getBackendUrl());
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <Server className="size-4" />
          <span className="hidden sm:inline">Backend</span>
          <span
            className={`size-2 rounded-full ${connected ? "bg-ok" : "bg-primary"}`}
            aria-label={connected ? "connected" : "not connected"}
          />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Execution backend</DialogTitle>
          <DialogDescription>
            Requests use this app&apos;s same-origin <code>/api</code> proxy by default. To connect
            directly instead, start the FastAPI backend from <code>backend/README.md</code> and
            paste its base URL here — the override is stored in this browser only.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="Same-origin proxy (or http://localhost:8000)"
            spellCheck={false}
            aria-label="Backend URL override"
          />
          <pre className="panel overflow-auto p-3 font-mono text-xs">{BACKEND_SETUP_COMMANDS}</pre>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setBackendUrl("");
                void refresh();
                setUrl("");
                onChange();
                showInfo("Backend URL cleared", "Using the same-origin proxy.");
              }}
            >
              Clear
            </Button>
            <Button onClick={save} disabled={checking}>
              {checking ? "Checking…" : "Save & test"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
