import type {
  Badge,
  CommunityDetail,
  CommunityFeed,
  CreatePost,
  ReportReason,
  Target,
} from "@/features/community/types";
import { apiRequest } from "@/services/api";

const base = "/api/community";
const write = (body?: object): RequestInit =>
  body ? { method: "POST", body: JSON.stringify(body) } : { method: "POST" };

export const communityApi = {
  list: (query: URLSearchParams, signal: AbortSignal) =>
    apiRequest<CommunityFeed>(`${base}/posts?${query}`, { signal, cache: "no-store" }),
  detail: (id: string, signal?: AbortSignal) =>
    apiRequest<CommunityDetail>(`${base}/posts/${encodeURIComponent(id)}`, {
      signal: signal ?? null,
      cache: "no-store",
    }),
  create: (payload: CreatePost) => apiRequest<CommunityDetail>(`${base}/posts`, write(payload)),
  comment: (id: string, body_md: string) =>
    apiRequest(`${base}/posts/${id}/comments`, write({ body_md })),
  accept: (id: string, commentId: number) =>
    apiRequest(`${base}/posts/${id}/accept/${commentId}`, write()),
  vote: (target: Target, id: number) => apiRequest(`${base}/${target}/${id}/vote`, write()),
  report: (target: Target, id: number, reason: ReportReason) =>
    apiRequest<{ hidden: boolean }>(`${base}/${target}/${id}/report`, write({ reason })),
  remove: (target: Target, id: number) =>
    apiRequest(`${base}/${target}/${id}`, { method: "DELETE" }),
  badges: (signal: AbortSignal) =>
    apiRequest<{ badges: Badge[] }>(`${base}/me/badges`, { signal, cache: "no-store" }),
};
