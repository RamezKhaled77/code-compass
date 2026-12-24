import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LandingPage } from "@/features/landing/LandingPage";

export const metadata: Metadata = {
  title: "Code Compass — Understand Every Line of C++",
  description:
    "Judge C++ solutions, replay execution step by step, explore algorithms and data structures, and practice with a competitive programming community.",
  openGraph: {
    title: "Code Compass — Understand Every Line of C++",
    description:
      "An interactive competitive programming workspace for judging, tracing, learning and competing.",
    type: "website",
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string | string[] }>;
}) {
  // Preserve bookmarks and shared practice links that previously targeted the judge at /.
  const { problem } = await searchParams;
  if (typeof problem === "string" && problem) {
    redirect(`/judge?${new URLSearchParams({ problem })}`);
  }
  return <LandingPage />;
}
