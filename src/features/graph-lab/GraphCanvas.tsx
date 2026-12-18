"use client";

import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { vertexLabel, type Graph, type GraphFrame } from "./model";

export function GraphCanvas({
  graph,
  frame,
  start,
  goal,
  mode = "view",
  selectedVertex = null,
  onVertex,
  onMove,
  onEdge,
}: {
  graph: Graph;
  frame: GraphFrame | null;
  start: number;
  goal: number;
  mode?: "view" | "move" | "connect" | "delete";
  selectedVertex?: number | null;
  onVertex?: (id: number) => void;
  onMove?: (id: number, x: number, y: number) => void;
  onEdge?: (id: number) => void;
}) {
  const marker = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const points = new Map(graph.vertices.map((v) => [v.id, v]));
  function move(event: PointerEvent<SVGSVGElement>) {
    if (drag === null || !svg.current) return;
    const matrix = svg.current.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    onMove?.(drag, Math.max(28, Math.min(612, point.x)), Math.max(28, Math.min(332, point.y)));
  }
  function keyboard(event: KeyboardEvent<SVGGElement>, id: number) {
    if (
      mode === "move" &&
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    ) {
      event.preventDefault();
      const point = points.get(id)!;
      const dx = event.key === "ArrowLeft" ? -10 : event.key === "ArrowRight" ? 10 : 0;
      const dy = event.key === "ArrowUp" ? -10 : event.key === "ArrowDown" ? 10 : 0;
      onMove?.(
        id,
        Math.max(28, Math.min(612, point.x + dx)),
        Math.max(28, Math.min(332, point.y + dy)),
      );
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onVertex?.(id);
    }
  }
  return (
    <svg
      ref={svg}
      viewBox="0 0 640 360"
      className={`mx-auto block w-full max-w-3xl ${mode === "move" ? "touch-none" : ""}`}
      role={mode === "view" ? "img" : "group"}
      aria-label="Graph canvas"
      onPointerMove={move}
      onPointerUp={() => setDrag(null)}
      onPointerCancel={() => setDrag(null)}
    >
      <defs>
        <marker id={marker} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
          <path d="M0 0 L6 3 L0 6 Z" fill="var(--ink)" />
        </marker>
      </defs>
      {graph.edges.map((edge) => {
        const a = points.get(edge.from)!,
          b = points.get(edge.to)!;
        const dx = b.x - a.x,
          dy = b.y - a.y,
          length = Math.hypot(dx, dy) || 1;
        const ux = dx / length,
          uy = dy / length;
        const bend = graph.directed ? 20 : 0;
        const mx = (a.x + b.x) / 2 - uy * bend,
          my = (a.y + b.y) / 2 + ux * bend;
        const path =
          "M " +
          (a.x + ux * 24) +
          " " +
          (a.y + uy * 24) +
          " Q " +
          mx +
          " " +
          my +
          " " +
          (b.x - ux * 26) +
          " " +
          (b.y - uy * 26);
        const selected = frame?.selected.includes(edge.id);
        const active = frame?.edge === edge.id;
        return (
          <g key={edge.id}>
            {onEdge && (
              <path
                d={path}
                stroke="transparent"
                strokeWidth="18"
                fill="none"
                onClick={() => onEdge(edge.id)}
                className="cursor-pointer"
              />
            )}
            <path
              d={path}
              stroke={active ? "var(--primary)" : selected ? "var(--ok-foreground)" : "var(--ink)"}
              strokeWidth={active || selected ? 4 : 2}
              fill="none"
              markerEnd={graph.directed ? "url(#" + marker + ")" : undefined}
              pointerEvents="none"
            />
            <g onClick={() => onEdge?.(edge.id)} className={onEdge ? "cursor-pointer" : ""}>
              <rect
                x={mx - 15}
                y={my - 12}
                width="30"
                height="24"
                rx="5"
                fill="var(--paper)"
                stroke="var(--ink)"
              />
              <text
                x={mx}
                y={my}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="13"
                fontWeight="600"
                fill="var(--ink)"
              >
                {edge.weight}
              </text>
            </g>
          </g>
        );
      })}
      {graph.vertices.map((v) => {
        const current = frame?.current === v.id || selectedVertex === v.id;
        const fill = current
          ? "var(--primary)"
          : frame?.visited.includes(v.id)
            ? "var(--ok)"
            : frame?.frontier.includes(v.id)
              ? "var(--info)"
              : "var(--paper)";
        return (
          <g
            key={v.id}
            transform={`translate(${v.x} ${v.y})`}
            role={mode === "view" ? undefined : "button"}
            tabIndex={mode === "view" ? undefined : 0}
            aria-label={"Vertex " + vertexLabel(v.id)}
            className={mode === "view" ? "" : "cursor-pointer"}
            onKeyDown={(event) => keyboard(event, v.id)}
            onClick={() => {
              if (mode !== "move" && mode !== "view") onVertex?.(v.id);
            }}
            onPointerDown={(event) => {
              if (mode === "move" && event.button === 0) {
                event.preventDefault();
                setDrag(v.id);
                svg.current?.setPointerCapture(event.pointerId);
              }
            }}
          >
            {(v.id === start || v.id === goal) && (
              <circle
                r="25"
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2"
                strokeDasharray={v.id === goal ? "4 3" : undefined}
              />
            )}
            <circle r="20" fill={fill} stroke="var(--ink)" strokeWidth="2" />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="16"
              fontWeight="700"
              fill={current ? "var(--primary-foreground)" : "var(--ink)"}
            >
              {vertexLabel(v.id)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
