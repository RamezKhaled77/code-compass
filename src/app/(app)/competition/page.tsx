import type { Metadata } from "next";

import { CompetitionPlaceholder } from "@/features/competition";

export const metadata: Metadata = {
  title: "Competition — Code Compass",
  description:
    "Daily C++ competition: three levels, qualification quizzes, and points for correctness and speed.",
};

export default function CompetitionPage() {
  return <CompetitionPlaceholder view="competition" />;
}
