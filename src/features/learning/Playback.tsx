"use client";

import type { usePlayback } from "./usePlayback";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";

export function Playback({ player }: { player: ReturnType<typeof usePlayback> }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => player.seek(0)} aria-label="Restart">
          <SkipBack className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!player.index}
          onClick={() => player.seek(player.index - 1)}
          aria-label="Previous step"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button size="sm" disabled={!player.last} onClick={player.toggle} className="gap-1.5">
          {player.playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          {player.playing ? "Pause" : "Play"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={player.index >= player.last}
          onClick={() => player.seek(player.index + 1)}
          aria-label="Next step"
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={player.index >= player.last}
          onClick={() => player.seek(player.last)}
          aria-label="Finish"
        >
          <SkipForward className="size-4" />
        </Button>
        <label className="ml-auto flex items-center gap-2 text-xs font-semibold">
          Speed
          <Select
            value={String(player.speed)}
            onValueChange={(value) => player.setSpeed(Number(value))}
          >
            <SelectTrigger
              aria-label="Playback speed"
              className="h-8 w-20 border-ink bg-paper px-2 font-mono text-xs shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[0.5, 1, 2, 4].map((value) => (
                <SelectItem key={value} value={String(value)} className="font-mono text-xs">
                  {value}×
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
      </div>
      <input
        type="range"
        aria-label="Playback position"
        min={0}
        max={player.last}
        value={player.index}
        onChange={(event) => player.seek(Number(event.target.value))}
        className="w-full accent-primary"
      />
      <p className="font-mono text-xs text-muted-foreground">
        Step {player.index + 1} / {player.last + 1}
      </p>
    </div>
  );
}
