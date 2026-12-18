import type { Metadata } from "next";

import { Visualizer } from "@/features/visualizer/Visualizer";

export const metadata: Metadata = {
  title: "Algorithm Visualizer — Code Compass",
  description: "Explore sorting, searching, and graph traversal with interactive algorithm steps.",
};

export default function VisualizerPage() {
  return <Visualizer />;
}
