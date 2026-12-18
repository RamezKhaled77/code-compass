import { cn } from "@/shared/utils";

type BrandMarkProps = {
  size?: "sm" | "md";
  className?: string;
};

export function BrandMark({ size = "sm", className }: BrandMarkProps) {
  const isMedium = size === "md";

  return (
    <span className={cn("flex items-center", isMedium ? "gap-2.5" : "gap-2", className)}>
      <span
        className={cn(
          "grid place-items-center border-[1.5px] border-ink bg-primary font-display text-sm font-bold text-primary-foreground",
          isMedium
            ? "size-9 shadow-hard-sm transition-transform group-hover:-translate-y-0.5"
            : "size-8",
        )}
      >
        C
      </span>
      <span className={cn("flex flex-col", isMedium ? "gap-0.5" : "leading-4")}>
        <span className={cn("font-display text-sm font-bold", isMedium && "leading-none")}>
          CP Judge
        </span>
        <span className={cn("text-[10px] text-muted-foreground", isMedium && "leading-none")}>
          &amp; Visual Tracer · C++
        </span>
      </span>
    </span>
  );
}
