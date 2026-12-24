import type { ArrayStep, Edge, GraphStep } from "./engine";

export function ArrayStage({ step }: { step: ArrayStep }) {
  const low = Math.min(...step.values);
  const high = Math.max(...step.values);
  return (
    <div className="flex min-h-72 items-end justify-center gap-1.5 overflow-x-auto px-1 pb-3 pt-8 sm:gap-3">
      {step.values.map((value, index) => {
        const active = step.active.includes(index);
        const settled = step.settled.includes(index);
        const height = 36 + ((value - low) / Math.max(1, high - low)) * 140;
        return (
          <div key={index} className="flex min-w-7 max-w-16 flex-1 flex-col items-center gap-1.5">
            <span className="font-mono text-xs font-semibold">{value}</span>
            <div
              className={`w-full rounded-t-sm border-[1.5px] border-ink transition-[height,background-color] duration-200 motion-reduce:transition-none ${
                settled ? "bg-ok" : active ? "bg-primary" : "bg-info"
              }`}
              style={{ height }}
              aria-label={`Index ${index}, value ${value}${settled ? ", settled" : active ? ", active" : ""}`}
            />
            <span className="font-mono text-[10px] text-muted-foreground">{index}</span>
          </div>
        );
      })}
    </div>
  );
}

export function GraphStage({
  step,
  count,
  edges,
  traversal,
}: {
  step: GraphStep;
  count: number;
  edges: Edge[];
  traversal: "bfs" | "dfs";
}) {
  const points = Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count;
    return { x: 280 + 190 * Math.cos(angle), y: 150 + 110 * Math.sin(angle) };
  });
  return (
    <div className="flex min-h-72 flex-col justify-center">
      <svg
        viewBox="0 0 560 300"
        className="mx-auto w-full max-w-2xl"
        role="img"
        aria-label="Graph traversal visualization"
      >
        {edges.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            x1={points[a]!.x}
            y1={points[a]!.y}
            x2={points[b]!.x}
            y2={points[b]!.y}
            stroke="var(--ink)"
            strokeWidth="2"
            opacity=".55"
          />
        ))}
        {points.map((point, index) => {
          const fill =
            step.current === index
              ? "var(--primary)"
              : step.visited.includes(index)
                ? "var(--ok)"
                : step.frontier.includes(index)
                  ? "var(--info)"
                  : "var(--paper)";
          return (
            <g key={index}>
              <circle
                cx={point.x}
                cy={point.y}
                r="21"
                fill={fill}
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <text
                x={point.x}
                y={point.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={step.current === index ? "var(--primary-foreground)" : "var(--ink)"}
                fontSize="16"
                fontWeight="700"
              >
                {String.fromCharCode(65 + index)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="text-center font-mono text-xs text-muted-foreground">
        {traversal === "bfs" ? "Queue" : "Stack"} ·{" "}
        {step.frontier.length
          ? step.frontier.map((v) => String.fromCharCode(65 + v)).join(" → ")
          : "Empty"}
      </div>
    </div>
  );
}
