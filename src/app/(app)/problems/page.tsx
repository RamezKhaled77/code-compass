import type { Metadata } from "next";

import { ProblemsContainer } from "@/features/problems";

export const metadata: Metadata = {
  title: "Create C++ Problems & Test Cases — CP Judge",
  description:
    "Author your own competitive programming problems: statement, difficulty, limits, starter code and as many stdin/expected test cases as you need.",
  openGraph: {
    title: "Create your own C++ problems",
    description:
      "Add problems with custom test cases to CP Judge and solve them with the judge and visual tracer.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function ProblemsPage() {
  return <ProblemsContainer />;
}
