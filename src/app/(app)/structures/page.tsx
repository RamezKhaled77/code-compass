import type { Metadata } from "next";

import { StructuresLab } from "@/features/structures/StructuresLab";

export const metadata: Metadata = {
  title: "Data Structures Lab — Code Compass",
  description:
    "Explore stack, queue, linked list, binary search tree, and heap operations step by step.",
};

export default function StructuresPage() {
  return <StructuresLab />;
}
