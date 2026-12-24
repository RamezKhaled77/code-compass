"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { TraceControls } from "@/features/judge/components/trace-player/TraceControls";
import { TraceEmptyState } from "@/features/judge/components/trace-player/TraceEmptyState";
import { TraceHeader } from "@/features/judge/components/trace-player/TraceHeader";
import { TraceOutput } from "@/features/judge/components/trace-player/TraceOutput";
import { TraceSource } from "@/features/judge/components/trace-player/TraceSource";
import { TraceStatePanels } from "@/features/judge/components/trace-player/TraceStatePanels";
import { TRACE_SPEEDS } from "@/features/judge/components/trace-player/constants";
import type { TracePlayerTab } from "@/features/judge/components/trace-player/types";
import { DEBUG_INSIGHTS_COPY as copy } from "@/features/judge/insights-copy";
import type { EngineKind } from "@/features/judge/types";
import { isTypingTarget } from "@/features/judge/shortcuts";
import type { TraceResponse } from "@/shared/types/cp";

// Owns trace playback state and composes controls, source, and current-step state panels.
export function TracePlayerContainer({
  trace,
  source,
  problemTitle,
  onClose,
  actions,
  engine,
}: {
  trace: TraceResponse;
  source: string;
  problemTitle?: string | undefined;
  onClose?: (() => void) | undefined;
  actions?: ReactNode;
  engine?: EngineKind | undefined;
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [tab, setTab] = useState<TracePlayerTab>("Variables");
  const lineRef = useRef<HTMLDivElement | null>(null);
  const sourceRef = useRef<HTMLDivElement | null>(null);

  const steps = trace.steps;
  const total = steps.length;
  const step = steps[Math.min(index, total - 1)]!;
  const previousStep = index > 0 ? steps[index - 1] : undefined;
  const lines = useMemo(() => source.split("\n"), [source]);

  useEffect(() => {
    if (!playing || total === 0) return;
    const interval = window.setInterval(() => {
      setIndex((current) => {
        if (current >= total - 1) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 700 / speed);
    return () => window.clearInterval(interval);
  }, [playing, speed, total]);

  useEffect(() => {
    const container = sourceRef.current;
    const activeLine = lineRef.current;
    if (!container || !activeLine) return;

    const containerBounds = container.getBoundingClientRect();
    const lineBounds = activeLine.getBoundingClientRect();

    // Adjust only the source's scroll position so playback never moves the page.
    if (lineBounds.top < containerBounds.top) {
      container.scrollTop += lineBounds.top - containerBounds.top;
    } else if (lineBounds.bottom > containerBounds.bottom) {
      container.scrollTop += lineBounds.bottom - containerBounds.bottom;
    }
  }, [index]);

  useEffect(() => {
    if (!onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      switch (event.key) {
        case "ArrowRight":
          event.preventDefault();
          setIndex((current) => Math.min(current + 1, total - 1));
          break;
        case "ArrowLeft":
          event.preventDefault();
          setIndex((current) => Math.max(current - 1, 0));
          break;
        case " ":
          event.preventDefault();
          setPlaying((current) => !current);
          break;
        case "Home":
          event.preventDefault();
          setIndex(0);
          break;
        case "End":
          event.preventDefault();
          setIndex(total - 1);
          break;
        case "0":
          setIndex(0);
          setPlaying(false);
          break;
        case "+":
        case "=":
          setSpeed(
            (current) =>
              TRACE_SPEEDS[Math.min(TRACE_SPEEDS.indexOf(current) + 1, TRACE_SPEEDS.length - 1)] ??
              current,
          );
          break;
        case "-":
          setSpeed(
            (current) => TRACE_SPEEDS[Math.max(TRACE_SPEEDS.indexOf(current) - 1, 0)] ?? current,
          );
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
      <TraceEmptyState
        actions={actions}
        problemTitle={problemTitle}
        error={trace.error}
        onClose={onClose}
      />
    );
  }

  return (
    <section className="panel-raised min-w-0 overflow-clip">
      <TraceHeader
        actions={actions}
        onClose={onClose}
        subtitle={`step ${index + 1} of ${total} · ${step.function}() · line ${step.line}`}
        problemTitle={problemTitle}
      />
      <TraceControls
        index={index}
        playing={playing}
        speed={speed}
        total={total}
        onFirst={() => setIndex(0)}
        onPrevious={() => setIndex((current) => Math.max(0, current - 1))}
        onTogglePlaying={() => setPlaying((current) => !current)}
        onNext={() => setIndex((current) => Math.min(total - 1, current + 1))}
        onLast={() => setIndex(total - 1)}
        onReset={() => {
          setIndex(0);
          setPlaying(false);
        }}
        onIndexChange={setIndex}
        onSpeedChange={setSpeed}
      />

      {trace.truncated && (
        <div className="border-b bg-warn px-3 py-1.5 text-xs text-warn-foreground">
          Trace truncated at {total} steps
          {onClose ? " — use a smaller input for visualization." : "."}
        </div>
      )}

      {engine === "browser" && (
        <div
          className="border-b bg-muted/50 px-3 py-2 text-xs text-muted-foreground"
          title={copy.backendRequired}
        >
          {copy.traceInsightsUnavailable}
        </div>
      )}
      {engine !== "browser" && trace.insights && trace.insights.length > 0 && (
        <div className="space-y-2 border-b p-3" aria-label={copy.traceInsights}>
          {trace.insights.map((insight, insightIndex) => {
            const target = trace.steps.findIndex((item) => item.step === insight.step);
            const stepNumber = insight.step + 1;
            return (
              <article
                key={`${insight.kind}-${insight.step}-${insightIndex}`}
                className="panel space-y-1 p-2"
              >
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  {insight.confidence === "confirmed" ? copy.detectedFromTrace : copy.possibleIssue}
                </p>
                <p className="text-xs font-semibold">{insight.message}</p>
                <p className="text-xs text-muted-foreground">{insight.evidence}</p>
                <button
                  type="button"
                  className="text-xs font-semibold text-primary underline underline-offset-2"
                  onClick={() => setIndex(target >= 0 ? target : Math.max(0, insight.step))}
                >
                  {copy.jumpToStep(stepNumber)}
                </button>
              </article>
            );
          })}
        </div>
      )}

      <div className="grid gap-0 lg:grid-cols-[1.6fr_1fr]">
        <TraceSource lines={lines} activeLine={step.line} lineRef={lineRef} sourceRef={sourceRef} />
        <TraceStatePanels step={step} previousStep={previousStep} tab={tab} onTabChange={setTab} />
      </div>

      {trace.stdout?.trim() && <TraceOutput output={trace.stdout} />}
    </section>
  );
}
