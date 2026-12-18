import type { Metadata } from "next";

import { LeaderboardContainer } from "@/features/competition";

export const metadata: Metadata = {
  title: "Leaderboard — Code Compass",
  description: "All-time and weekly rankings for the Code Compass daily C++ competition.",
};

export default function LeaderboardPage() {
  return <LeaderboardContainer />;
}
