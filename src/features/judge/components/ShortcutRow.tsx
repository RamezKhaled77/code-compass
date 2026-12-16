import type { Shortcut } from "@/features/judge/types";

export function ShortcutRow({ shortcut }: { shortcut: Shortcut }) {
  return (
    <li className="flex items-center gap-3 px-3 py-1.5 text-xs">
      <span className="flex-1">{shortcut.label}</span>
      <kbd className="chip shrink-0 bg-band font-mono text-[10px]">{shortcut.keys}</kbd>
    </li>
  );
}
