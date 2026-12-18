import type { Metadata } from "next";

import { RegisterContainer } from "@/features/auth";

export const metadata: Metadata = {
  title: "Create your account — CP Judge",
  description: "Create a CP Judge account for your C++ judging work and a future leaderboard.",
};

export default function RegisterPage() {
  return <RegisterContainer />;
}
