import { getLatestPosts } from "@/app/lib/api";
import HomeClient from "@/app/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const latestPosts = await getLatestPosts(3);
  return <HomeClient latestPosts={latestPosts} />;
}
