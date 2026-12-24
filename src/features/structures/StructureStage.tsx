import { useId } from "react";
import { AnimatePresence, motion } from "motion/react";

import type { Frame, Structure } from "./model";

const activeClass = "border-ink bg-primary text-primary-foreground";
const idleClass = "border-ink bg-info text-ink";

export function StructureStage({ frame }: { frame: Frame }) {
  const { state, active } = frame;
  if (state.kind === "list") return <ListStage state={state} active={active} />;
  if (state.kind === "bst" || state.kind === "heap")
    return <TreeStage state={state} active={active} />;
  if (!state.values.length) return <EmptyStage />;
  if (state.kind === "stack") {
    return (
      <div
        className="flex min-h-72 flex-col items-center justify-end gap-1.5 py-4"
        aria-label="Stack from top to bottom"
      >
        <span className="font-mono text-xs text-muted-foreground">Top</span>
        <AnimatePresence initial={false}>
          {[...state.values].reverse().map((value, reversedIndex) => {
            const index = state.values.length - 1 - reversedIndex;
            return (
              <motion.div
                key={index}
                layout="position"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`w-32 rounded border-[1.5px] px-4 py-1.5 text-center font-mono text-sm font-semibold transition-colors ${active.includes(index) ? activeClass : idleClass}`}
              >
                {value}
              </motion.div>
            );
          })}
        </AnimatePresence>
        <span className="w-36 border-t-2 border-ink" />
      </div>
    );
  }
  return (
    <div
      className="flex min-h-72 flex-col items-center justify-center gap-3 overflow-x-auto py-4"
      aria-label="Queue from front to rear"
    >
      <div className="flex gap-1 font-mono text-xs text-muted-foreground">
        <span>Front</span>
        <span>→</span>
        <span>Rear</span>
      </div>
      <div className="flex max-w-full gap-1 overflow-x-auto px-1">
        <AnimatePresence initial={false}>
          {state.values.map((value, index) => (
            <motion.div
              key={`${value}-${state.values.slice(0, index).filter((item) => item === value).length}`}
              layout="position"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className={`min-w-10 rounded border-[1.5px] px-2 py-3 text-center font-mono text-sm font-semibold transition-colors ${active.includes(index) ? activeClass : idleClass}`}
            >
              {value}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function EmptyStage() {
  return (
    <div className="grid min-h-72 place-items-center font-mono text-sm text-muted-foreground">
      Empty structure
    </div>
  );
}

function ListStage({
  state,
  active,
}: {
  state: Extract<Structure, { kind: "list" }>;
  active: number[];
}) {
  const marker = useId();
  if (!state.nodes.length) return <EmptyStage />;
  const width = Math.max(340, state.nodes.length * 88 + 36);
  const positions = new Map(state.nodes.map((node, index) => [node.id, 48 + index * 88]));
  return (
    <div className="flex min-h-72 items-center overflow-x-auto py-4">
      <svg
        viewBox={`0 0 ${width} 180`}
        style={{ minWidth: Math.min(width, 700), width }}
        role="img"
        aria-label={`Linked list. Head: ${state.head ?? "null"}. ${state.nodes.map((node) => `Node ${node.id} contains ${node.value}, next ${node.next ?? "null"}`).join(". ")}`}
      >
        <defs>
          <marker id={marker} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6 Z" fill="var(--ink)" />
          </marker>
        </defs>
        {state.nodes.map((node) => {
          const x = positions.get(node.id)!;
          const next = node.next === null ? null : positions.get(node.next);
          if (next == null) return null;
          const forward = next > x;
          const y = forward ? 105 : 65;
          const bend = forward ? 145 : 25;
          const path = `M ${x} ${y} Q ${(x + next) / 2} ${bend} ${next} ${y}`;
          return (
            <motion.path
              key={node.id}
              initial={false}
              animate={{ d: path }}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="1.8"
              markerEnd={`url(#${marker})`}
            />
          );
        })}
        {state.nodes.map((node) => {
          const x = positions.get(node.id)!;
          return (
            <g key={node.id}>
              {state.head === node.id && (
                <text x={x} y="47" textAnchor="middle" fontSize="12" fill="var(--ink)">
                  Head
                </text>
              )}
              <rect
                x={x - 26}
                y="65"
                width="52"
                height="40"
                rx="5"
                stroke="var(--ink)"
                strokeWidth="1.8"
                fill={active.includes(node.id) ? "var(--primary)" : "var(--info)"}
              />
              <text
                x={x}
                y="85"
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fontWeight="600"
                fill={active.includes(node.id) ? "var(--primary-foreground)" : "var(--ink)"}
              >
                {node.value}
              </text>
              {node.next === null && (
                <text x={x} y="124" textAnchor="middle" fontSize="11" fill="var(--ink)">
                  null
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function TreeStage({
  state,
  active,
}: {
  state:
    Extract<Structure, { kind: "bst" }> | Extract<Structure, { kind: "stack" | "queue" | "heap" }>;
  active: number[];
}) {
  const isHeap = state.kind === "heap";
  const nodes = isHeap
    ? state.values.map((value, id) => ({
        id,
        value,
        left: id * 2 + 1 < state.values.length ? id * 2 + 1 : null,
        right: id * 2 + 2 < state.values.length ? id * 2 + 2 : null,
      }))
    : state.kind === "bst"
      ? state.nodes
      : [];
  const root = isHeap ? (nodes.length ? 0 : null) : state.kind === "bst" ? state.root : null;
  if (root === null) return <EmptyStage />;
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const positions = new Map<number, { x: number; y: number }>();
  const width = Math.max(340, nodes.length * 62 + 36);
  let rank = 0;
  let depth = 0;
  function place(id: number | null, level: number) {
    if (id === null) return;
    const node = byId.get(id)!;
    place(node.left, level + 1);
    positions.set(id, {
      x: 30 + ((rank++ + 0.5) * (width - 60)) / nodes.length,
      y: 32 + level * 65,
    });
    depth = Math.max(depth, level);
    place(node.right, level + 1);
  }
  place(root, 0);
  const height = Math.max(180, depth * 65 + 65);
  return (
    <div className="space-y-2 py-3">
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="mx-auto block"
          style={{ minWidth: Math.min(width, 560), width: "100%", maxWidth: 560, maxHeight: 380 }}
          role="img"
          aria-label={`${isHeap ? "Max heap" : "Binary search tree"}. ${nodes.map((node) => `Value ${node.value}, left ${node.left === null ? "empty" : byId.get(node.left)?.value}, right ${node.right === null ? "empty" : byId.get(node.right)?.value}`).join(". ")}`}
        >
          {nodes.flatMap((node) =>
            [node.left, node.right]
              .filter((child): child is number => child !== null)
              .map((child) => {
                const from = positions.get(node.id)!;
                const to = positions.get(child)!;
                return (
                  <line
                    key={`${node.id}-${child}`}
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke="var(--ink)"
                    strokeWidth="1.8"
                  />
                );
              }),
          )}
          {nodes.map((node) => {
            const point = positions.get(node.id)!;
            return (
              <motion.g key={node.id} initial={false} animate={{ x: point.x, y: point.y }}>
                <circle
                  cx="0"
                  cy="0"
                  r="22"
                  stroke="var(--ink)"
                  strokeWidth="1.8"
                  fill={active.includes(node.id) ? "var(--primary)" : "var(--info)"}
                />
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="14"
                  fontWeight="600"
                  fill={active.includes(node.id) ? "var(--primary-foreground)" : "var(--ink)"}
                >
                  {node.value}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
      {isHeap && "values" in state && (
        <div className="flex flex-wrap justify-center gap-1" aria-label="Heap array">
          {state.values.map((value, index) => (
            <div
              key={index}
              className={`min-w-9 rounded border px-1.5 py-1 text-center font-mono text-xs ${active.includes(index) ? activeClass : idleClass}`}
            >
              {value}
              <span className="block text-[10px] opacity-75">{index}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
