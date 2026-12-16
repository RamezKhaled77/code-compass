import { ArrowLeft, Download, Upload } from "lucide-react";
import Link from "next/link";

import { Button } from "@/shared/components/ui/button";

export function ProblemsHeader({
  onImport,
  onExport,
}: {
  onImport: (file: File) => void;
  onExport: () => void;
}) {
  return (
    <header className="border-b-[1.5px] border-ink bg-band">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 text-xs font-semibold">
          <ArrowLeft className="size-4" />
          Back to judge
        </Link>
        <div className="ml-auto flex items-center gap-2">
          <label className="cursor-pointer">
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onImport(file);
                event.target.value = "";
              }}
            />
            <span className="chip bg-paper inline-flex items-center gap-1.5">
              <Upload className="size-3.5" /> Import
            </span>
          </label>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={onExport}>
            <Download className="size-4" /> Export
          </Button>
        </div>
      </div>
    </header>
  );
}
