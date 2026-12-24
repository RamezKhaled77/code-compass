import type { TRACE_TABS } from "@/features/judge/components/trace-player/constants";

export type TracePlayerTab = (typeof TRACE_TABS)[number];

export type TraceIndexPointer = {
  name: string;
  index: number;
};
