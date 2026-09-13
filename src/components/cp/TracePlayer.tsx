import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { CallStackPanel, DataStructuresPanel, VariablesPanel } from "./TracePanels";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isTypingTarget } from "@/lib/shortcuts";
import type { TraceResponse } from "@/lib/cp-types";

const SPEEDS = [0.5, 1, 2, 4];
const TABS = ["Variables", "Call Stack", "Data Structures"] as const;
type Tab = (typeof TABS)[number];

export function TracePlayer({
  trace,
  source,
  problemTitle,
  onClose,
}: {
  trace: TraceResponse;
  source: string;
  problemTitle?: string | undefined;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<Tab>("Variables");
  const lineRef = useRef<HTMLDivElement | null>(null);

  const steps = trace.steps;
  const total = steps.length;
  const step = steps[Math.min(index, total - 1)]!;
  const prevStep = index > 0 ? steps[index - 1] : undefined;
  const lines = useMemo(() => source.split("\n"), [source]);

  useEffect(() => {
    if (!playing || total === 0) return;
    const id = window.setInterval(() => {
      setIndex((i) => {
        if (i >= total - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 700 / speed);
    return () => window.clearInterval(id);
  }, [playing, speed, total]);

  useEffect(() => {
    lineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      switch (e.key) {
        case "ArrowRight":
          e.preventDefault();
          setIndex((i) => Math.min(i + 1, total - 1));
          break;
        case "ArrowLeft":
          e.preventDefault();
          setIndex((i) => Math.max(i - 1, 0));
          break;
        case " ":
          e.preventDefault();
          setPlaying((p) => !p);
          break;
        case "Home":
          e.preventDefault();
          setIndex(0);
          break;
        case "End":
          e.preventDefault();
          setIndex(total - 1);
          break;
        case "0":
          setIndex(0);
          setPlaying(false);
          break;
        case "+":
        case "=":
          setSpeed((s) => SPEEDS[Math.min(SPEEDS.indexOf(s) + 1, SPEEDS.length - 1)] ?? s);
          break;
        case "-":
          setSpeed((s) => SPEEDS[Math.max(SPEEDS.indexOf(s) - 1, 0)] ?? s);
          break;
        case "1":
          setTab("Variables");
          break;
        case "2":
          setTab("Call Stack");
          break;
        case "3":
          setTab("Data Structures");
          break;
        case "Escape":
          onClose();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [total, onClose]);

  if (!total) {
    return (
      <section className="panel-raised space-y-3 p-4">
        <Header onClose={onClose} subtitle="no steps captured" problemTitle={problemTitle} />
        <pre className="panel p-3 font-mono text-xs whitespace-pre-wrap">
          {trace.error || "The tracer returned no steps for this program."}
        </pre>
      </section>
    );
  }

  return (
    <section className="panel-raised overflow-hidden">
      <Header
        onClose={onClose}
        subtitle={`step ${index + 1} of ${total} · ${step.function}() · line ${step.line}`}
        problemTitle={problemTitle}
      />

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2 border-b bg-band px-3 py-2">
        <Button size="icon" variant="outline" onClick={() => setIndex(0)} aria-label="First step">
          <SkipBack className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          aria-label="Step back"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          size="icon"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
          aria-label="Step forward"
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => setIndex(total - 1)}
          aria-label="Last step"
        >
          <SkipForward className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => {
            setIndex(0);
            setPlaying(false);
          }}
          aria-label="Reset"
        >
          <RotateCcw className="size-4" />
        </Button>

        <input
          type="range"
          min={0}
          max={total - 1}
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
          aria-label="Scrub trace"
          className="mx-2 h-1.5 min-w-40 flex-1 cursor-pointer appearance-none rounded-full bg-muted accent-primary outline-none"
        />

        <div className="flex items-center gap-1">
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={cn("chip font-mono", speed === s ? "bg-ink text-paper" : "bg-paper")}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>

      {trace.truncated && (
        <div className="border-b bg-warn px-3 py-1.5 text-xs text-warn-foreground">
          Trace truncated at {total} steps — use a smaller input for visualization.
        </div>
      )}

      <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
        {/* Source with current line highlighted */}
        <div className="max-h-[28rem] overflow-auto border-b bg-paper lg:border-b-0 lg:border-r">
          <pre className="py-2 font-mono text-xs leading-6">
            {lines.map((text, i) => {
              const n = i + 1;
              const active = n === step.line;
              return (
                <div
                  key={n}
                  ref={active ? lineRef : undefined}
                  className={cn("flex gap-3 px-3", active && "trace-line-active")}
                >
                  <span className="w-8 shrink-0 select-none text-right text-muted-foreground">
                    {n}
                  </span>
                  <span className="whitespace-pre">{text || " "}</span>
                </div>
              );
            })}
          </pre>
        </div>

        {/* State panels */}
        <div className="flex min-h-[20rem] flex-col">
          <div className="flex gap-1 border-b bg-band px-2 py-1.5">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn("chip", tab === t ? "bg-ink text-paper" : "bg-paper")}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-auto p-3">
            {tab === "Variables" && (
              <VariablesPanel locals={step.locals} previous={prevStep?.locals ?? []} />
            )}
            {tab === "Call Stack" && <CallStackPanel stack={step.stack} />}
            {tab === "Data Structures" && (
              <DataStructuresPanel
                arrays={step.arrays}
                locals={step.locals}
                previous={prevStep?.arrays ?? []}
                accesses={step.array_accesses}
              />
            )}
          </div>
        </div>
      </div>

      {trace.stdout?.trim() && (
        <div className="border-t bg-muted/60 p-3">
          <div className="mb-1 text-[10px] uppercase tracking-wide text-muted-foreground">
            Program output
          </div>
          <pre className="panel max-h-28 overflow-auto p-2 font-mono text-xs whitespace-pre-wrap">
            {trace.stdout}
          </pre>
        </div>
      )}
    </section>
  );
}

function Header({
  subtitle,
  problemTitle,
  onClose,
}: {
  subtitle: string;
  problemTitle?: string | undefined;
  onClose: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-b bg-paper px-3 py-2">
      <h2 className="text-sm font-bold">Trace player</h2>
      {problemTitle && (
        <span
          className="chip max-w-[16rem] truncate bg-band font-mono text-[10px]"
          title={`Trace of: ${problemTitle}`}
        >
          {problemTitle}
        </span>
      )}
      <span className="font-mono text-xs text-muted-foreground">{subtitle}</span>
      <Button
        size="icon"
        variant="ghost"
        className="ml-auto"
        onClick={onClose}
        aria-label="Close trace"
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
