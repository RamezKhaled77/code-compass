"use client";

import { useReducedMotion } from "motion/react";

import Motion from "@/shared/components/animation/Motion";
import {
  activeBackgroundTransition,
  reducedActiveBackgroundTransition,
} from "@/shared/components/animation/variants";
import { Button, type ButtonProps } from "@/shared/components/ui/button";
import { cn } from "@/shared/utils";

type FilterButtonProps = Omit<ButtonProps, "variant"> & {
  active: boolean;
  layoutId: string;
};

export function FilterButton({
  active,
  layoutId,
  className,
  children,
  size = "sm",
  ...props
}: FilterButtonProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <Button
      type="button"
      size={size}
      variant="outline"
      aria-pressed={active}
      className={cn(
        "relative isolate border-ink/25 bg-paper shadow-none hover:border-ink hover:bg-band",
        active &&
          "border-transparent bg-transparent font-semibold text-primary-foreground hover:bg-transparent hover:text-primary-foreground",
        className,
      )}
      {...props}
    >
      {active && (
        <Motion
          as="span"
          layoutId={layoutId}
          transition={
            shouldReduceMotion ? reducedActiveBackgroundTransition : activeBackgroundTransition
          }
          className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] border border-ink bg-primary shadow-hard-sm"
          aria-hidden="true"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </Button>
  );
}
