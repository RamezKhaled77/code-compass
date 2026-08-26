import { Server } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, getBackendUrl, setBackendUrl } from "@/lib/cp-api";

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

  const save = async () => {
    setBackendUrl(url || getBackendUrl());
    setChecking(true);
    try {
      await api.health();
      toast.success("Backend connected");
      onChange();
      setOpen(false);
    } catch (err) {
      toast.error(`Could not reach backend: ${(err as Error).message}`);
    } finally {
      setChecking(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setUrl(getBackendUrl());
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
            Real compilation and GDB tracing run in Docker, which cannot run on this
            hosting. Start the FastAPI backend from <code>backend/README.md</code> and
            paste its base URL here — it is stored in this browser only.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://localhost:8000"
            spellCheck={false}
          />
          <pre className="panel overflow-auto p-3 font-mono text-xs">
            {`cd backend
docker build -t cpjudge-runner ./runner
pip install -r requirements.txt
uvicorn app.main:app --port 8000`}
          </pre>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setBackendUrl("");
                setUrl("");
                onChange();
                toast.info("Backend URL cleared");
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
