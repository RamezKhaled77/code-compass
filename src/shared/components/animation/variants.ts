import type { Transition, Variants } from "motion/react";

export const activeBackgroundTransition: Transition = {
  type: "spring",
  visualDuration: 0.25,
  bounce: 0,
};

export const reducedActiveBackgroundTransition: Transition = {
  duration: 0,
};

export const collapsibleContentVariants: Variants = {
  hidden: {
    height: 0,
    opacity: 0,
  },
  visible: {
    height: "auto",
    opacity: 1,
    transition: {
      height: { duration: 0.3, ease: [0.16, 1, 0.3, 1] },
      opacity: { duration: 0.16 },
    },
  },
  exit: {
    height: 0,
    opacity: 0,
    transition: {
      height: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
      opacity: { duration: 0.12 },
    },
  },
};

export const reducedCollapsibleContentVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.15 } },
  exit: { opacity: 0, transition: { duration: 0.1 } },
};
