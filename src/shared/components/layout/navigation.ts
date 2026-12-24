import {
  BarChart3,
  Code2,
  FilePlus2,
  GitBranch,
  Layers,
  MessagesSquare,
  Scale,
  Swords,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export interface AppNavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface AppNavGroup {
  label: string;
  items: AppNavItem[];
}

export const APP_NAV_GROUPS: AppNavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/judge", label: "Judge", icon: Code2 },
      { href: "/problems", label: "Problems", icon: FilePlus2 },
      { href: "/community", label: "Community", icon: MessagesSquare },
    ],
  },
  {
    label: "Learn",
    items: [
      { href: "/visualizer", label: "Algorithms", icon: BarChart3 },
      { href: "/structures", label: "Structures", icon: Layers },
      { href: "/graph-lab", label: "Graph Lab", icon: GitBranch },
      { href: "/comparison", label: "Comparison", icon: Scale },
    ],
  },
  {
    label: "Compete",
    items: [
      { href: "/competition", label: "Competition", icon: Swords },
      { href: "/competition/leaderboard", label: "Leaderboard", icon: Trophy },
    ],
  },
];

/** Judge is exact; Competition owns the level/quiz routes but not Leaderboard. */
export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/judge") return pathname === "/judge";
  if (href === "/competition") {
    return (
      pathname === "/competition" ||
      pathname.startsWith("/competition/levels") ||
      pathname.startsWith("/competition/quiz")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
