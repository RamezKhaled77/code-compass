import type { Badge } from "@/features/community/types";

const labels: Record<string, string> = {
  first_post: "First post",
  first_comment: "First comment",
  trace_sharer: "Trace sharer",
  accepted_answer: "Accepted answer",
  well_received: "Well received",
};

export function BadgeChips({ badges }: { badges: Badge[] }) {
  return badges.map(({ badge_key }) => (
    <span key={badge_key} className="chip bg-band text-xs font-medium text-foreground">
      {labels[badge_key] ?? badge_key}
    </span>
  ));
}
