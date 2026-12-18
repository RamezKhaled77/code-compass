import Link from "next/link";

import { BrandMark } from "@/shared/components/layout/BrandMark";
import { Button } from "@/shared/components/ui/button";

const links = [
  ["/", "Judge"],
  ["/visualizer", "Algorithms"],
  ["/structures", "Structures"],
  ["/graph-lab", "Graph Lab"],
  ["/comparison", "Comparison"],
] as const;

export function LearningHeader({ current }: { current: string }) {
  return (
    <header className="border-b-[1.5px] border-ink bg-band">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-4">
        <BrandMark />
        <nav aria-label="Learning navigation" className="flex flex-wrap gap-2">
          {links.map(([href, label]) => (
            <Button key={href} asChild size="sm" variant={current === href ? "default" : "outline"}>
              <Link href={href} aria-current={current === href ? "page" : undefined}>
                {label}
              </Link>
            </Button>
          ))}
        </nav>
      </div>
    </header>
  );
}
