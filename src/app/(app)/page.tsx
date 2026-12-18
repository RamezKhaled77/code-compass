import type { Metadata } from "next";

import { JudgeContainer } from "@/features/judge";

export const metadata: Metadata = {
  title: "CP Judge & Visual Tracer — Run and Debug C++ Step by Step",
  description:
    "Judge C++ solutions against test cases and replay real GDB execution traces: variables, call stack and array state, step by step.",
  openGraph: {
    title: "CP Judge & Visual Tracer",
    description:
      "Compile real C++ with g++, judge it against test cases, and visualize execution with a GDB-powered trace player.",
  },
};

export default function JudgePage() {
  return <JudgeContainer />;
}
