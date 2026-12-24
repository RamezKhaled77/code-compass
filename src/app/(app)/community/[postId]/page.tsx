import { notFound } from "next/navigation";

import { DetailContainer } from "@/features/community";

export default async function PostPage({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  if (!/^[1-9][0-9]{0,18}$/.test(postId)) notFound();
  return <DetailContainer postId={postId} />;
}
