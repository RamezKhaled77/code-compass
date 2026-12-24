import type { Author } from "@/features/community/types";
import { BadgeChips } from "@/features/community/components/BadgeChips";

export function AuthorLine({ author }: { author: Author }) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
      <span className="break-all font-semibold">{author.username}</span>
      <BadgeChips badges={author.badges.slice(0, 3)} />
    </span>
  );
}
