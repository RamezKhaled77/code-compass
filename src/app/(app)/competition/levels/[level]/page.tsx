import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LevelContainer } from "@/features/competition";
import { isCompetitionLevel, LEVEL_META } from "@/features/competition/constants";

type LevelParams = Promise<{ level: string }>;

export async function generateMetadata({ params }: { params: LevelParams }): Promise<Metadata> {
  const { level } = await params;
  const label = isCompetitionLevel(level) ? LEVEL_META[level].label : "Level";
  return {
    title: `${label} level — Code Compass Competition`,
    description: `Daily ${label.toLowerCase()} C++ questions: complete or fix code against hidden tests.`,
  };
}

export default async function LevelPage({ params }: { params: LevelParams }) {
  const { level } = await params;
  if (!isCompetitionLevel(level)) notFound();
  return <LevelContainer level={level} />;
}
