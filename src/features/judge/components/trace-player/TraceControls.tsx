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
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b bg-band px-2 py-2 sm:px-3">
      <div className="grid w-full grid-cols-6 gap-1 sm:flex sm:w-auto sm:gap-2">
        <Button
          size="icon"
          variant="outline"
          className="w-full px-0 sm:size-11"
          onClick={onFirst}
          aria-label="First step"
        >
          <SkipBack className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="w-full px-0 sm:size-11"
          onClick={onPrevious}
          aria-label="Step back"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          size="icon"
          className="w-full px-0 sm:size-11"
          onClick={onTogglePlaying}
          aria-label={playing ? "Pause" : "Play"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="w-full px-0 sm:size-11"
          onClick={onNext}
          aria-label="Step forward"
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="w-full px-0 sm:size-11"
          onClick={onLast}
          aria-label="Last step"
        >
          <SkipForward className="size-4" />
        </Button>
        <Button
          size="icon"
          variant="outline"
          className="w-full px-0 sm:size-11"
          onClick={onReset}
          aria-label="Reset"
        >
          <RotateCcw className="size-4" />
        </Button>
      </div>
      <input
        type="range"
        min={0}
        max={total - 1}
        value={index}
        onChange={(event) => onIndexChange(Number(event.target.value))}
        aria-label="Scrub trace"
        className="mx-0 h-11 min-w-0 flex-1 cursor-pointer accent-primary outline-none sm:mx-2 sm:h-8 sm:min-w-20 lg:h-1.5 lg:min-w-40 lg:appearance-none lg:rounded-full lg:bg-muted"
      />
      <div className="flex items-center gap-1">
        {TRACE_SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onSpeedChange(option)}
            className={cn(
              "chip relative isolate min-h-9 cursor-pointer px-2 font-mono transition-colors motion-reduce:transition-none sm:min-h-11 lg:min-h-0 lg:px-[0.55rem]",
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
