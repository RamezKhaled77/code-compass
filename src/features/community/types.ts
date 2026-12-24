import type { TraceResponse } from "@/shared/types/cp";

export type Badge = { badge_key: string; awarded_at: string };
export type Author = { id: number; username: string; badges: Badge[] };
export type ReportReason = "spam" | "abuse" | "off_topic" | "other";
export type Target = "posts" | "comments";

type Entry = {
  id: number;
  title: string;
  problem_id: string | null;
  problem_title: string | null;
  author: Author;
  tags: string[];
  score: number;
  created_at: string;
};

type Visibility = {
  status: "visible" | "hidden" | "deleted";
  hidden: boolean;
  hidden_reason: string | null;
};

export type FeedItem = Entry & {
  has_trace: boolean;
  has_code: boolean;
  accepted: boolean;
  comment_count: number;
};

export type CommunityFeed = { items: FeedItem[]; page: number; total: number; has_more: boolean };

export type CommunityPost = Entry &
  Visibility & {
    body_md: string;
    code: string | null;
    trace_json: TraceResponse | null;
    trace_engine: string | null;
    accepted_comment_id: number | null;
  };

export type CommunityComment = Visibility & {
  id: number;
  author: Author;
  body_md: string;
  score: number;
  created_at: string;
  accepted: boolean;
  viewer_has_voted: boolean;
  is_author: boolean;
};

export type CommunityDetail = {
  post: CommunityPost;
  comments: CommunityComment[];
  viewer: { authenticated: boolean; is_author: boolean; is_admin: boolean; has_voted: boolean };
};

export type CreatePost = {
  title: string;
  body_md: string;
  code: string | null;
  tags: string[];
  problem_id: string | null;
  problem_title: string | null;
  trace_json: TraceResponse | null;
  trace_engine: "backend" | null;
};
