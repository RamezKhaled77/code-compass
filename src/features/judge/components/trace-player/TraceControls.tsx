import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";

import { ActiveProblemBackground } from "@/features/judge/components/problem-sidebar/ActiveProblemBackground";
import { TRACE_SPEEDS } from "@/features/judge/components/trace-player/constants";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils";

export function TraceControls({
  index,
  playing,
  speed,
  total,
  onFirst,
  onPrevious,
  onTogglePlaying,
  onNext,
  onLast,
  onReset,
  onIndexChange,
  onSpeedChange,
}: {
  index: number;
  playing: boolean;
  speed: number;
  total: number;
  onFirst: () => void;
  onPrevious: () => void;
  onTogglePlaying: () => void;
  onNext: () => void;
  onLast: () => void;
  onReset: () => void;
  onIndexChange: (index: number) => void;
  onSpeedChange: (speed: number) => void;
}) {
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-band px-3 py-2">
      <Button size="icon" variant="outline" onClick={onFirst} aria-label="First step">
        <SkipBack className="size-4" />
      </Button>
      <Button size="icon" variant="outline" onClick={onPrevious} aria-label="Step back">
        <ChevronLeft className="size-4" />
      </Button>
      <Button size="icon" onClick={onTogglePlaying} aria-label={playing ? "Pause" : "Play"}>
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>
      <Button size="icon" variant="outline" onClick={onNext} aria-label="Step forward">
        <ChevronRight className="size-4" />
      </Button>
      <Button size="icon" variant="outline" onClick={onLast} aria-label="Last step">
        <SkipForward className="size-4" />
      </Button>
      <Button size="icon" variant="outline" onClick={onReset} aria-label="Reset">
        <RotateCcw className="size-4" />
      </Button>
      <input
        type="range"
        min={0}
        max={total - 1}
        value={index}
        onChange={(event) => onIndexChange(Number(event.target.value))}
        aria-label="Scrub trace"
        className="mx-2 h-1.5 min-w-40 flex-1 cursor-pointer appearance-none rounded-full bg-muted accent-primary outline-none"
      />
      <div className="flex items-center gap-1">
        {TRACE_SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onSpeedChange(option)}
            className={cn(
              "chip relative isolate cursor-pointer font-mono transition-colors motion-reduce:transition-none",
              speed === option
                ? "text-paper"
                : "bg-paper hover:border-primary/50 hover:bg-primary/10 hover:text-primary",
            )}
          >
            {speed === option && (
              <ActiveProblemBackground layoutId="trace-speed-active" className="bg-ink" />
            )}
            {option}x
          </button>
        ))}
      </div>
    </div>
  );
}
