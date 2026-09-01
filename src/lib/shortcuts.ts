export interface Shortcut {
  keys: string;
  label: string;
}

export interface ShortcutGroup {
  group: string;
  items: Shortcut[];
}

/** True when the event target is a text field / the Monaco editor. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest?.(".monaco-editor"));
}

export const SHORTCUTS: ShortcutGroup[] = [
  {
    group: "General",
    items: [
      { keys: "?", label: "Show / hide this shortcuts sheet" },
      { keys: "Esc", label: "Close trace player or dialog" },
    ],
  },
  {
    group: "Code",
    items: [
      { keys: "Ctrl / ⌘ + Enter", label: "Run against test cases" },
      { keys: "R", label: "Run against test cases" },
      { keys: "V", label: "Visualize (build a trace)" },
      { keys: "Shift + R", label: "Reset editor to starter code" },
      { keys: "C", label: "Copy the code to the clipboard" },
      { keys: "E", label: "Focus the editor" },
      { keys: "I", label: "Focus the input (stdin) box" },
    ],
  },
  {
    group: "Problems",
    items: [
      { keys: "J / ↓", label: "Next problem" },
      { keys: "K / ↑", label: "Previous problem" },
      { keys: "P", label: "Jump to the custom playground" },
    ],
  },
  {
    group: "Trace player",
    items: [
      { keys: "Space", label: "Play / pause" },
      { keys: "→", label: "Step forward" },
      { keys: "←", label: "Step back" },
      { keys: "Home", label: "Go to the first step" },
      { keys: "End", label: "Go to the last step" },
      { keys: "0", label: "Reset the trace to step 1" },
      { keys: "+ / =", label: "Increase playback speed" },
      { keys: "-", label: "Decrease playback speed" },
      { keys: "1 / 2 / 3", label: "Variables / Call stack / Data structures tab" },
    ],
  },
];
