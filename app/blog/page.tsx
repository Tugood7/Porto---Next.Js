import type { Metadata } from "next";
import { getAllPosts } from "@/app/lib/api";
import BlogClient from "./BlogClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Technical articles on IoT, ESP32, Deep Learning, Web Development, and STEM mentoring by Tu Bagus Dwi Fikri.",
};

export default async function BlogPage() {
  const allPosts = await getAllPosts();
  return <BlogClient posts={allPosts} />;
}
