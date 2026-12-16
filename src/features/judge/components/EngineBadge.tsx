import { Cpu, FlaskConical } from "lucide-react";

import type { EngineKind } from "@/features/judge/types";

/**
 * Always states which engine produced a given verdict or trace, so an
 * approximate browser result can never be mistaken for real g++/GDB output.
 */
export function EngineBadge({ engine }: { engine: EngineKind }) {
  const backend = engine === "backend";
  return (
    <span
      className={`chip gap-1.5 font-mono text-[10px] ${backend ? "bg-band" : "bg-paper"}`}
      title={
        backend
          ? "Compiled with g++ and executed/traced under GDB by the connected backend. Container sandboxing is enforced by the backend host's own configuration (see backend/README.md)."
          : "Produced by the built-in browser interpreter — an approximation of a C++ subset, not real compilation."
      }
    >
      {backend ? <Cpu className="size-3" /> : <FlaskConical className="size-3" />}
      {backend ? "Verified via real backend" : "Approximate — browser engine"}
    </span>
  );
}
