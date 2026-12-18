"use client";

import { useReducedMotion } from "motion/react";

import Motion from "@/shared/components/animation/Motion";
import {
  activeBackgroundTransition,
  reducedActiveBackgroundTransition,
} from "@/shared/components/animation/variants";
import { cn } from "@/shared/utils";

export function ActiveProblemBackground({
  layoutId = "active-problem-background",
  className,
}: {
  layoutId?: string;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <Motion
      as="span"
      layoutId={layoutId}
      transition={
        shouldReduceMotion ? reducedActiveBackgroundTransition : activeBackgroundTransition
      }
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-primary/12",
        className,
      )}
      aria-hidden="true"
    />
  );
}
