"use client";

import Link from "next/link";
import { useApp } from "@/app/context/AppProviders";
import { uiText } from "@/data/portfolio";
import { Post } from "@/interfaces/post";
import { ArrowRightIcon } from "./Icons";

interface PostListProps {
  posts: Post[];
}

const categoryBadge: Record<Post["category"], string> = {
  IoT: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20",
  Web: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/20",
  AI: "bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/20",
  Networking:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20",
  Education:
    "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20",
};

function formatDate(dateStr: string, lang: "id" | "en") {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default function PostList({ posts }: PostListProps) {
  const { lang } = useApp();

  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {posts.map((post) => {
        const mediaCount =
          (post.coverMedia?.url ? 1 : 0) +
          post.sections.filter((s) => s.media?.url).length +
          (post.gallery?.length ?? 0);
        const hasVideo =
          post.coverMedia?.type === "video" ||
          post.sections.some((s) => s.media?.type === "video") ||
          (post.gallery?.some((g) => g.type === "video") ?? false);

        return (
          <article
            key={post.slug}
            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-zinc-200/80 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
          >
            <div>
              {/* Optional Cover Media Thumbnail */}
              {post.coverMedia?.url && (
                <Link
                  href={`/blog/${post.slug}`}
                  className="relative block aspect-[16/9] w-full overflow-hidden border-b border-zinc-200/70 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  {post.coverMedia.type === "video" ? (
                    <>
                      <video
                        src={post.coverMedia.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/35">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-lg backdrop-blur-xs transition group-hover:scale-110">
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="ml-0.5 h-5 w-5"
                            aria-hidden="true"
                          >
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </span>
                      </span>
                    </>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.coverMedia.url}
                      alt={post.title[lang]}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  {mediaCount > 0 && (
                    <span className="absolute right-2.5 bottom-2.5 rounded-full bg-zinc-950/75 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white backdrop-blur-xs">
                      {hasVideo ? "Video" : "Foto"}
                      {mediaCount > 1 ? ` · ${mediaCount}` : ""}
                    </span>
                  )}
                </Link>
              )}

              <div className="p-6 pb-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-medium ring-1 ring-inset ${categoryBadge[post.category]}`}
                  >
                    {post.category}
                  </span>
                  <span className="font-mono">
                    {formatDate(post.date, lang)} · {post.readTimeMinutes}{" "}
                    {uiText.sections.minRead[lang]}
                  </span>
                </div>

                <h3 className="text-base font-semibold leading-snug text-zinc-900 transition-colors group-hover:text-emerald-600 dark:text-zinc-100 dark:group-hover:text-emerald-400">
                  <Link href={`/blog/${post.slug}`}>{post.title[lang]}</Link>
                </h3>

                <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {post.excerpt[lang]}
                </p>

                {post.tags.length > 0 && (
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800/80 dark:text-zinc-400"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-zinc-100 px-6 py-3.5 dark:border-zinc-800/80">
              <Link
                href={`/blog/${post.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 transition-all group-hover:gap-2.5 dark:text-emerald-400"
              >
                <span>{uiText.sections.readArticle[lang]}</span>
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
