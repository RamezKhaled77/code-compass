"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { MotionConfig } from "motion/react";

import { FilterButton } from "@/features/learning/FilterButton";
import { Button } from "@/shared/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select";
import {
  createStructure,
  kinds,
  parseNumbers,
  runOperation,
  seedValues,
  sizeOf,
  structures,
  type Frame,
  type OperationId,
  type Structure,
  type StructureKind,
} from "./model";
import { StructureStage } from "./StructureStage";

export function StructuresLab() {
  const [selected, setSelected] = useState<StructureKind>("stack");
  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl space-y-5 px-3 py-6 sm:px-4">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-widest text-primary">
            Learning lab
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Data Structures Lab</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Run operations and follow how each structure changes, one step at a time.
          </p>
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="panel space-y-1 p-3" aria-label="Data structures">
            <h2 className="mb-2 px-2 font-display text-sm font-bold">Structures</h2>
            {kinds.map((kind) => (
              <FilterButton
                key={kind}
                active={selected === kind}
                layoutId="structures-kind-active"
                onClick={() => setSelected(kind)}
                className="h-auto min-h-9 w-full justify-start px-2.5 py-2 text-left text-sm"
              >
                {structures[kind].name}
              </FilterButton>
            ))}
          </aside>
          <div className="min-w-0">
            {kinds.map((kind) => (
              <div key={kind} hidden={selected !== kind}>
                <StructurePlayer kind={kind} visible={selected === kind} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

function initialFrame(state: Structure): Frame {
  return { state, active: [], note: "Choose an operation to begin.", output: null };
}

function StructurePlayer({ kind, visible }: { kind: StructureKind; visible: boolean }) {
  const definition = structures[kind];
  const [baseline, setBaseline] = useState(() => createStructure(kind, seedValues));
  const [current, setCurrent] = useState(baseline);
  const [frames, setFrames] = useState<Frame[]>(() => [initialFrame(baseline)]);
  const [operation, setOperation] = useState<OperationId>(definition.operations[0]!.id);
  const [value, setValue] = useState("42");
  const [indexValue, setIndexValue] = useState("0");
  const [values, setValues] = useState(seedValues.join(", "));
  const [seed, setSeed] = useState(seedValues.join(", "));
  const [error, setError] = useState("");
  const [seedError, setSeedError] = useState("");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const selected = definition.operations.find((item) => item.id === operation)!;
  const last = frames.length - 1;
  const frame = frames[index]!;
  const busy = index < last;

  useEffect(() => {
    if (!visible || !playing || index >= last) return;
    const timer = window.setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 >= last) setPlaying(false);
    }, 850 / speed);
    return () => window.clearTimeout(timer);
  }, [visible, playing, index, last, speed]);

  function seek(next: number) {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(last, next)));
  }

  function parseValue() {
    const parsed = parseNumbers(value);
    if (parsed.length !== 1) throw new Error("Enter one integer.");
    return parsed[0]!;
  }

  function execute() {
    try {
      if (
        !/^\d+$/.test(indexValue.trim()) &&
        (selected.input === "index" || selected.input === "indexValue")
      ) {
        throw new Error("Enter a non-negative integer index.");
      }
      const args = {
        value: selected.input === "value" || selected.input === "indexValue" ? parseValue() : 0,
        index: Number(indexValue),
        values: selected.input === "values" ? parseNumbers(values, true) : [],
      };
      const next = runOperation(current, operation, args);
      setCurrent(next.at(-1)!.state);
      setFrames(next);
      setIndex(0);
      setPlaying(next.length > 1);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not run the operation.");
    }
  }

  function loadSeed() {
    try {
      const next = createStructure(kind, parseNumbers(seed, true));
      setBaseline(next);
      resetTo(next);
      setSeedError("");
    } catch (cause) {
      setSeedError(cause instanceof Error ? cause.message : "Invalid initial values.");
    }
  }

  function resetTo(next: Structure) {
    setCurrent(next);
    setFrames([initialFrame(next)]);
    setIndex(0);
    setPlaying(false);
    setError("");
  }

  return (
    <div className="space-y-4">
      <section className="panel-raised overflow-hidden">
        <div className="border-b-[1.5px] border-ink bg-band px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold">{definition.name}</h2>
            <span className="chip bg-paper">{sizeOf(frame.state)} / 12 values</span>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{definition.description}</p>
        </div>
        <div className="space-y-4 p-4">
          <div className="rounded-md border border-ink/30 bg-background px-2 sm:px-4">
            <MotionConfig reducedMotion="user">
              <StructureStage frame={frame} />
            </MotionConfig>
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => seek(0)}
                disabled={last === 0}
                aria-label="Restart playback"
              >
                <SkipBack className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => seek(index - 1)}
                disabled={index === 0}
                aria-label="Previous step"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <Button
                size="sm"
                disabled={last === 0}
                className="gap-1.5"
                onClick={() => {
                  if (index === last) setIndex(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
                {playing ? "Pause" : "Play"}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => seek(index + 1)}
                disabled={index === last}
                aria-label="Next step"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => seek(last)}
                disabled={index === last}
                aria-label="Finish operation"
              >
                <SkipForward className="size-4" />
              </Button>
              <label className="ml-auto flex items-center gap-2 text-xs font-semibold">
                Speed
                <Select value={String(speed)} onValueChange={(value) => setSpeed(Number(value))}>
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
              max={last}
              value={index}
              onChange={(event) => seek(Number(event.target.value))}
              className="w-full accent-primary"
            />
            <p className="font-mono text-xs text-muted-foreground">
              Step {index + 1} / {frames.length}
            </p>
          </div>
          <div className="rounded-md border border-ink bg-highlight/35 p-3" aria-live="polite">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Current step
            </p>
            <p className="mt-1 text-sm font-medium">{frame.note}</p>
            {frame.output !== null && (
              <p className="mt-2 font-mono text-sm">Result · {frame.output}</p>
            )}
          </div>
        </div>
      </section>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Operations</h2>
        <div className="flex flex-wrap gap-2">
          {definition.operations.map((item) => (
            <FilterButton
              key={item.id}
              active={operation === item.id}
              layoutId={`structure-${kind}-operation-active`}
              disabled={busy}
              onClick={() => {
                setOperation(item.id);
                setError("");
              }}
            >
              {item.label}
            </FilterButton>
          ))}
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          Time complexity · {selected.complexity}
          {kind === "bst" && selected.complexity === "O(h)" ? " (h = tree height)" : ""}
        </p>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            execute();
          }}
        >
          {(selected.input === "value" || selected.input === "indexValue") && (
            <label className="space-y-1 text-xs font-semibold">
              Value
              <input
                className="block w-28 rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                disabled={busy}
              />
            </label>
          )}
          {(selected.input === "index" || selected.input === "indexValue") && (
            <label className="space-y-1 text-xs font-semibold">
              Index
              <input
                className="block w-24 rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                value={indexValue}
                onChange={(event) => setIndexValue(event.target.value)}
                disabled={busy}
              />
            </label>
          )}
          {selected.input === "values" && (
            <label className="min-w-48 flex-1 space-y-1 text-xs font-semibold">
              Heap values
              <input
                className="block w-full rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
                value={values}
                onChange={(event) => setValues(event.target.value)}
                disabled={busy}
              />
            </label>
          )}
          <Button size="sm" type="submit" disabled={busy}>
            Run {selected.label.toLowerCase()}
          </Button>
        </form>
        {busy && (
          <p className="text-xs text-muted-foreground">Finish playback to run another operation.</p>
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {error}
          </p>
        )}
      </section>
      <section className="panel space-y-3 p-4">
        <h2 className="font-display text-lg font-bold">Initial values</h2>
        <p className="text-xs text-muted-foreground">
          Load up to 12 integers between −999 and 999. Leave blank for an empty structure.
          {kind === "bst" && " Tree values must be unique."}
        </p>
        <label className="block space-y-1 text-xs font-semibold">
          Starting values
          <input
            className="block w-full rounded border border-ink bg-paper px-3 py-2 font-mono text-sm"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
          />
        </label>
        {seedError && (
          <p role="alert" className="text-sm font-semibold text-primary">
            {seedError}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={loadSeed}>
            Load values
          </Button>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => resetTo(baseline)}>
            <RotateCcw className="size-4" /> Reset
          </Button>
        </div>
      </section>
    </div>
  );
}
