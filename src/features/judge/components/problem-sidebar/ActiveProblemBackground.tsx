"use client";

import { useReducedMotion } from "motion/react";

import Motion from "@/shared/components/animation/Motion";
import {
  activeBackgroundTransition,
  reducedActiveBackgroundTransition,
} from "@/shared/components/animation/variants";

export function ActiveProblemBackground() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <Motion
      as="span"
      layoutId="active-problem-background"
      transition={
        shouldReduceMotion ? reducedActiveBackgroundTransition : activeBackgroundTransition
      }
      className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-primary/12"
      aria-hidden="true"
    />
  );
}
