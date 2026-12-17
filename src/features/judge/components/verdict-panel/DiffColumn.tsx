import { cn } from "@/shared/utils";

export function DiffColumn({
  label,
  mine,
  other,
}: {
  label: string;
  mine: string[];
  other: string[];
}) {
  const rows = Math.max(mine.length, other.length);

  return (
    <div className="panel min-w-0 overflow-hidden">
      <div className="border-b bg-band px-2 py-1 font-semibold">{label}</div>
      <pre className="max-h-48 overflow-auto p-2 font-mono leading-5">
        {Array.from({ length: rows }, (_, index) => {
          const current = mine[index] ?? "";
          const comparison = other[index] ?? "";
          const different = current.trimEnd() !== comparison.trimEnd();
          return (
            <div key={index} className={cn("-mx-2 px-2", different && "bg-primary/15")}>
              <span className="mr-2 select-none text-muted-foreground">
                {String(index + 1).padStart(2, " ")}
              </span>
              {current || " "}
            </div>
          );
        })}
      </pre>
    </div>
  );
}
