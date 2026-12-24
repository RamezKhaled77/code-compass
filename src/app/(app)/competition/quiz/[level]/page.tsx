import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { QuizContainer } from "@/features/competition";
import { isCompetitionLevel, LEVEL_META } from "@/features/competition/constants";

type QuizParams = Promise<{ level: string }>;

export async function generateMetadata({ params }: { params: QuizParams }): Promise<Metadata> {
  const { level } = await params;
  const label = isCompetitionLevel(level) ? LEVEL_META[level].label : "Level";
  return {
    title: `${label} qualification quiz — Code Compass`,
    description: `20 C++ questions in 5 minutes. Score 14 to unlock the ${label.toLowerCase()} level.`,
  };
}

export default async function QuizPage({ params }: { params: QuizParams }) {
  const { level } = await params;
  if (!isCompetitionLevel(level)) notFound();
  return <QuizContainer level={level} />;
}
