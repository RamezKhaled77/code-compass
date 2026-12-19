import { NewPostContainer } from "@/features/community";

export default async function NewPostPage({
  searchParams,
}: {
  searchParams: Promise<{ shared?: string | string[] }>;
}) {
  const { shared } = await searchParams;
  return <NewPostContainer key={shared === "1" ? "shared" : "blank"} shared={shared === "1"} />;
}
