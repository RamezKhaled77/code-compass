import { Keyboard } from "lucide-react";

import { ShortcutGroup } from "@/features/judge/components/ShortcutGroup";
import { SHORTCUTS } from "@/features/judge/shortcuts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";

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
            Press <kbd className="chip bg-band font-mono">?</kbd> any time to open this sheet.
            Shortcuts are ignored while you are typing in the editor or an input.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {SHORTCUTS.map((group) => (
            <ShortcutGroup key={group.group} group={group} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
