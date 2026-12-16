import { ShortcutRow } from "@/features/judge/components/ShortcutRow";
import type { ShortcutGroup as ShortcutGroupData } from "@/features/judge/types";

export function ShortcutGroup({ group }: { group: ShortcutGroupData }) {
  return (
    <div className="panel overflow-hidden">
      <div className="border-b bg-band px-3 py-1.5 font-display text-xs font-bold">
        {group.group}
      </div>
      <ul className="divide-y">
        {group.items.map((shortcut) => (
          <ShortcutRow key={shortcut.keys + shortcut.label} shortcut={shortcut} />
        ))}
      </ul>
    </div>
  );
}
