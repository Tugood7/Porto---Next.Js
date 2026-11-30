import { Post } from "@/interfaces/post";
import { getPortfolioData } from "./store";

export async function getAllPosts(): Promise<Post[]> {
  const { posts } = await getPortfolioData();
  return [...posts].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

export async function getLatestPosts(limit = 3): Promise<Post[]> {
  const all = await getAllPosts();
  return all.slice(0, limit);
}

export async function getPostBySlug(slug: string): Promise<Post | undefined> {
  const { posts } = await getPortfolioData();
  return posts.find((post) => post.slug === slug);
}
