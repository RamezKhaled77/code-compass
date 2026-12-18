"use client";

import { motion, useReducedMotion } from "motion/react";

import { cn } from "@/shared/utils";

// The signature competition moment: a stamped verdict landing on the result.
export function VerdictStamp({
  label,
  tone = "primary",
  className,
}: {
  label: string;
  tone?: "primary" | "ok" | "muted";
  className?: string;
}) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.span
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.4, rotate: -6 }}
      animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: -2 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        "inline-block border-2 px-3 py-1 font-display text-lg font-bold uppercase tracking-[0.18em]",
        tone === "primary" && "border-primary text-primary",
        tone === "ok" && "border-ok-foreground text-ok-foreground",
        tone === "muted" && "border-muted-foreground text-muted-foreground",
        className,
      )}
    >
      {label}
    </motion.span>
  );
}
