import type { TraceResponse } from "@/shared/types/cp";

export type EngineKind = "backend" | "browser";

export type TraceSession = {
  trace: TraceResponse;
  source: string;
  engine: EngineKind;
  problemTitle: string;
  problemId?: string | null;
  stdin?: string;
};

export interface Shortcut {
  keys: string;
  label: string;
}

export interface ShortcutGroup {
  group: string;
  items: Shortcut[];
}
