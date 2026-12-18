import type { Metadata } from "next";
import { GraphLab } from "@/features/graph-lab/GraphLab";

export const metadata: Metadata = {
  title: "Interactive Graph Lab — Code Compass",
  description: "Edit graphs and explore graph algorithms step by step.",
};
export default function GraphLabPage() {
  return <GraphLab />;
}
