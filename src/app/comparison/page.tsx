import type { Metadata } from "next";
import { Comparison } from "@/features/comparison/Comparison";

export const metadata: Metadata = {
  title: "Algorithm Comparison — Code Compass",
  description: "Compare algorithms side by side using shared inputs.",
};
export default function ComparisonPage() {
  return <Comparison />;
}
