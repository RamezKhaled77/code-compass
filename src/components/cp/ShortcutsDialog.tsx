import { Keyboard } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SHORTCUTS } from "@/lib/shortcuts";

export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Keyboard className="size-4" />
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Press <kbd className="chip bg-band font-mono">?</kbd> any time to open this
            sheet. Shortcuts are ignored while you are typing in the editor or an input.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          {SHORTCUTS.map((group) => (
            <div key={group.group} className="panel overflow-hidden">
              <div className="border-b bg-band px-3 py-1.5 font-display text-xs font-bold">
                {group.group}
              </div>
              <ul className="divide-y">
                {group.items.map((s) => (
                  <li
                    key={s.keys + s.label}
                    className="flex items-center gap-3 px-3 py-1.5 text-xs"
                  >
                    <span className="flex-1">{s.label}</span>
                    <kbd className="chip shrink-0 bg-band font-mono text-[10px]">
                      {s.keys}
                    </kbd>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
