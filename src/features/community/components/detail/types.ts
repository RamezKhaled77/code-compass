import type { CommunityDetail } from "@/features/community/types";

export type RunAction = (run: () => Promise<unknown>, success: string) => Promise<boolean>;
export type Comment = CommunityDetail["comments"][number];
