"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useApp } from "@/app/context/AppProviders";
import { uiText } from "@/data/portfolio";
import { Post, PostMedia } from "@/interfaces/post";
import { ArrowLeftIcon, ArrowRightIcon } from "@/app/components/Icons";

interface BlogDetailClientProps {
  post: Post;
  prevPost?: Post | null;
  nextPost?: Post | null;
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
    month: "long",
    year: "numeric",
  }).format(date);
}

const likeListeners = new Set<() => void>();
function subscribeLikes(cb: () => void) {
  likeListeners.add(cb);
  return () => {
    likeListeners.delete(cb);
  };
}

export default function BlogDetailClient({
  post,
  prevPost,
  nextPost,
}: BlogDetailClientProps) {
  const { lang } = useApp();
  const [readProgress, setReadProgress] = useState(0);
  const [activeSection, setActiveSection] = useState<number>(0);
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [tocOpenMobile, setTocOpenMobile] = useState(false);

  const likeStorageKey = `porto_post_liked_${post.slug}`;
  const liked = useSyncExternalStore(
    subscribeLikes,
    () => {
      try {
        return localStorage.getItem(likeStorageKey) === "1";
      } catch {
        return false;
      }
    },
    () => false
  );

  const toggleLike = () => {
    try {
      const next = !liked;
      if (next) {
        localStorage.setItem(likeStorageKey, "1");
      } else {
        localStorage.removeItem(likeStorageKey);
      }
      likeListeners.forEach((fn) => fn());
    } catch {
      // ignore storage errors
    }
  };

  // Collect all clickable media items for Lightbox navigation
  const allMedia = useMemo<PostMedia[]>(() => {
    const items: PostMedia[] = [];
    if (post.coverMedia?.url) items.push(post.coverMedia);
    post.sections.forEach((sec) => {
      if (sec.media?.url) items.push(sec.media);
    });
    if (post.gallery?.length) {
      post.gallery.forEach((item) => {
        if (item.url) items.push(item);
      });
    }
    return items;
  }, [post]);

  const openLightboxByUrl = (url: string) => {
    const idx = allMedia.findIndex((m) => m.url === url);
    if (idx >= 0) setLightboxIndex(idx);
  };

  // Reading progress bar on scroll
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollTop = doc.scrollTop;
      const maxScroll = doc.scrollHeight - doc.clientHeight;
      if (maxScroll <= 0) {
        setReadProgress(0);
        return;
      }
      setReadProgress(Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Track active section for Table of Contents
  useEffect(() => {
    const sectionEls = post.sections
      .map((_, idx) => document.getElementById(`article-section-${idx}`))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idStr = entry.target.id.replace("article-section-", "");
            const parsed = Number(idStr);
            if (!Number.isNaN(parsed)) setActiveSection(parsed);
          }
        });
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [post.sections]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % allMedia.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + allMedia.length) % allMedia.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, allMedia.length]);

  const handleCopyCode = async (idx: number, snippet: string) => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedCodeIdx(idx);
      window.setTimeout(() => setCopiedCodeIdx(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore
    }
  };

  const tocItems = post.sections
    .map((sec, idx) => ({
      idx,
      label: sec.heading?.[lang]?.trim() || "",
    }))
    .filter((item) => item.label.length > 0);

  const shareUrl = `https://porto.tugoodly.my.id/blog/${post.slug}`;
  const shareTitle = post.title[lang];

  return (
    <>
      {/* Fixed Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="fixed left-0 top-16 z-40 h-0.5 w-full bg-zinc-200/50 dark:bg-zinc-800/60"
      >
        <div
          className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-400 transition-[width] duration-150"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <article className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-500 transition hover:text-emerald-600 dark:text-zinc-400 dark:hover:text-emerald-400"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>{uiText.blogDetail.backToBlog[lang]}</span>
        </Link>

        {/* Article Header */}
        <header className="mt-6 border-b border-zinc-200/80 pb-8 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-500 dark:text-zinc-400">
            <span
              className={`rounded-full px-2.5 py-0.5 font-medium ring-1 ring-inset ${categoryBadge[post.category]}`}
            >
              {post.category}
            </span>
            <span className="font-mono">{formatDate(post.date, lang)}</span>
            <span>·</span>
            <span className="font-mono">
              {post.readTimeMinutes} {uiText.sections.minRead[lang]}
            </span>
            {allMedia.length > 0 && (
              <>
                <span>·</span>
                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                  {allMedia.length} media
                </span>
              </>
            )}
          </div>

          <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
            {post.title[lang]}
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            {post.excerpt[lang]}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-zinc-100 px-2.5 py-1 font-mono text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Quick Interactive Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLike}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  liked
                    ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill={liked ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2"
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                >
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
                <span>
                  {liked
                    ? lang === "id"
                      ? "Disukai"
                      : "Liked"
                    : lang === "id"
                      ? "Suka"
                      : "Like"}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-zinc-300 hover:bg-zinc-50 cursor-pointer dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <span>
                  {copiedLink
                    ? lang === "id"
                      ? "Tautan Disalin!"
                      : "Link Copied!"
                    : lang === "id"
                      ? "Salin Tautan"
                      : "Copy Link"}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Hero Cover Media */}
        {post.coverMedia?.url && (
          <figure className="mt-8 overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            {post.coverMedia.type === "video" ? (
              <video
                src={post.coverMedia.url}
                controls
                playsInline
                preload="metadata"
                className="max-h-[520px] w-full bg-black object-contain"
              />
            ) : (
              <button
                type="button"
                onClick={() => openLightboxByUrl(post.coverMedia!.url)}
                className="group relative block w-full cursor-zoom-in overflow-hidden"
                aria-label={lang === "id" ? "Perbesar gambar" : "Zoom image"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.coverMedia.url}
                  alt={post.coverMedia.caption?.[lang] || post.title[lang]}
                  className="max-h-[520px] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                />
                <span className="absolute right-3 bottom-3 rounded-lg bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-90 backdrop-blur-xs transition group-hover:opacity-100">
                  {lang === "id" ? "Klik untuk perbesar" : "Click to zoom"}
                </span>
              </button>
            )}
            {post.coverMedia.caption?.[lang] && (
              <figcaption className="border-t border-zinc-200/70 bg-white px-4 py-2.5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-400">
                {post.coverMedia.caption[lang]}
              </figcaption>
            )}
          </figure>
        )}

        {/* Mobile Table of Contents */}
        {tocItems.length > 1 && (
          <div className="mt-6 rounded-2xl border border-zinc-200/80 bg-white p-4 lg:hidden dark:border-zinc-800 dark:bg-zinc-900/60">
            <button
              type="button"
              onClick={() => setTocOpenMobile((prev) => !prev)}
              className="flex w-full items-center justify-between text-xs font-semibold uppercase tracking-wider text-zinc-700 cursor-pointer dark:text-zinc-300"
            >
              <span>{lang === "id" ? "Daftar Isi" : "Table of Contents"}</span>
              <span>{tocOpenMobile ? "−" : "+"}</span>
            </button>
            {tocOpenMobile && (
              <ul className="mt-3 space-y-1.5 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                {tocItems.map((item) => (
                  <li key={item.idx}>
                    <a
                      href={`#article-section-${item.idx}`}
                      onClick={() => setTocOpenMobile(false)}
                      className={`block rounded-lg px-2.5 py-1.5 text-xs transition ${
                        activeSection === item.idx
                          ? "bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                      }`}
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Main Content + Desktop Sticky TOC */}
        <div
          className={`mt-8 grid gap-10 ${
            tocItems.length > 1 ? "lg:grid-cols-[1fr_240px]" : ""
          }`}
        >
          {/* Article Body */}
          <div className="min-w-0 space-y-10">
            {post.sections.map((section, idx) => (
              <section
                key={idx}
                id={`article-section-${idx}`}
                className="scroll-mt-24 space-y-4"
              >
                {section.heading?.[lang] && (
                  <h2 className="text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-100">
                    {section.heading[lang]}
                  </h2>
                )}

                {section.paragraphs[lang]
                  .filter((p) => p.trim().length > 0)
                  .map((paragraph, pIdx) => (
                    <p
                      key={pIdx}
                      className="text-base leading-relaxed text-zinc-700 dark:text-zinc-300"
                    >
                      {paragraph}
                    </p>
                  ))}

                {/* Inline Section Media */}
                {section.media?.url && (
                  <figure className="overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900">
                    {section.media.type === "video" ? (
                      <video
                        src={section.media.url}
                        controls
                        playsInline
                        preload="metadata"
                        className="max-h-[460px] w-full bg-black object-contain"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => openLightboxByUrl(section.media!.url)}
                        className="group relative block w-full cursor-zoom-in overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={section.media.url}
                          alt={
                            section.media.caption?.[lang] ||
                            section.heading?.[lang] ||
                            post.title[lang]
                          }
                          className="max-h-[460px] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                        />
                        <span className="absolute right-3 bottom-3 rounded-lg bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
                          {lang === "id" ? "Perbesar" : "Zoom"}
                        </span>
                      </button>
                    )}
                    {section.media.caption?.[lang] && (
                      <figcaption className="border-t border-zinc-200/70 bg-white px-4 py-2 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-400">
                        {section.media.caption[lang]}
                      </figcaption>
                    )}
                  </figure>
                )}

                {/* Interactive Code Block with Copy Button */}
                {section.code && (
                  <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
                    <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2 font-mono text-xs text-zinc-400">
                      <span>{section.code.language}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(idx, section.code!.snippet)}
                        className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[11px] font-medium text-zinc-300 transition hover:border-emerald-500/60 hover:text-emerald-300 cursor-pointer"
                      >
                        {copiedCodeIdx === idx
                          ? lang === "id"
                            ? "Tersalin!"
                            : "Copied!"
                          : lang === "id"
                            ? "Salin Kode"
                            : "Copy Code"}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-emerald-300 sm:text-sm">
                      <code>{section.code.snippet}</code>
                    </pre>
                  </div>
                )}
              </section>
            ))}

            {/* Interactive Media Gallery */}
            {post.gallery && post.gallery.length > 0 && (
              <section className="space-y-4 border-t border-zinc-200/80 pt-8 dark:border-zinc-800/80">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                    {lang === "id"
                      ? "Galeri Dokumentasi"
                      : "Documentation Gallery"}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {lang === "id"
                      ? "Klik foto atau video untuk melihat dalam layar penuh."
                      : "Click any photo or video to view in fullscreen."}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {post.gallery.map((item, gIdx) => (
                    <figure
                      key={`${item.url}-${gIdx}`}
                      className="group overflow-hidden rounded-2xl border border-zinc-200/80 bg-white dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <button
                        type="button"
                        onClick={() => openLightboxByUrl(item.url)}
                        className="relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden bg-zinc-100 dark:bg-zinc-950"
                      >
                        {item.type === "video" ? (
                          <>
                            <video
                              src={item.url}
                              muted
                              playsInline
                              preload="metadata"
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-zinc-900 shadow-lg transition group-hover:scale-110">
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
                            src={item.url}
                            alt={item.caption?.[lang] || `Gallery ${gIdx + 1}`}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        )}
                      </button>
                      {item.caption?.[lang] && (
                        <figcaption className="border-t border-zinc-100 px-3.5 py-2 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                          {item.caption[lang]}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {/* Share & Engagement Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-5 dark:border-zinc-800 dark:bg-zinc-900/50">
              <div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                  {lang === "id"
                    ? "Artikel ini bermanfaat?"
                    : "Found this article helpful?"}
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {lang === "id"
                    ? "Beri apresiasi atau bagikan ke rekan Anda."
                    : "Leave a like or share it with your network."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleLike}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                    liked
                      ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300"
                      : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{liked ? "♥" : "♡"}</span>
                  <span>
                    {liked
                      ? lang === "id"
                        ? "Terima Kasih!"
                        : "Liked!"
                      : lang === "id"
                        ? "Sukai"
                        : "Like"}
                  </span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${shareTitle} — ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-emerald-400 hover:text-emerald-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-emerald-500/50 dark:hover:text-emerald-400"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-sky-400 hover:text-sky-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-sky-500/50 dark:hover:text-sky-400"
                >
                  LinkedIn
                </a>
              </div>
            </div>

            {/* Previous / Next Article Navigation */}
            {(prevPost || nextPost) && (
              <div className="grid gap-4 border-t border-zinc-200/80 pt-8 sm:grid-cols-2 dark:border-zinc-800/80">
                {prevPost ? (
                  <Link
                    href={`/blog/${prevPost.slug}`}
                    className="group rounded-2xl border border-zinc-200/80 bg-white p-4 transition hover:border-emerald-500/50 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-emerald-500/40"
                  >
                    <p className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <ArrowLeftIcon className="h-3 w-3" />
                      <span>
                        {lang === "id" ? "Artikel Sebelumnya" : "Previous Article"}
                      </span>
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-zinc-900 group-hover:text-emerald-600 dark:text-zinc-100 dark:group-hover:text-emerald-400">
                      {prevPost.title[lang]}
                    </p>
                  </Link>
                ) : (
                  <div />
                )}
                {nextPost && (
                  <Link
                    href={`/blog/${nextPost.slug}`}
                    className="group rounded-2xl border border-zinc-200/80 bg-white p-4 text-right transition hover:border-emerald-500/50 hover:shadow-xs dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-emerald-500/40"
                  >
                    <p className="inline-flex items-center justify-end gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <span>
                        {lang === "id" ? "Artikel Berikutnya" : "Next Article"}
                      </span>
                      <ArrowRightIcon className="h-3 w-3" />
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-zinc-900 group-hover:text-emerald-600 dark:text-zinc-100 dark:group-hover:text-emerald-400">
                      {nextPost.title[lang]}
                    </p>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Desktop Sticky Table of Contents */}
          {tocItems.length > 1 && (
            <aside className="hidden lg:block">
              <div className="sticky top-24 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-500 dark:text-zinc-400">
                  {lang === "id" ? "Daftar Isi" : "On This Page"}
                </p>
                <ul className="mt-3 space-y-1">
                  {tocItems.map((item) => (
                    <li key={item.idx}>
                      <a
                        href={`#article-section-${item.idx}`}
                        className={`block rounded-lg px-2.5 py-1.5 text-xs leading-snug transition ${
                          activeSection === item.idx
                            ? "bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                            : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        }`}
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <div className="flex items-center justify-between font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                    <span>{lang === "id" ? "Progres Baca" : "Reading"}</span>
                    <span>{Math.round(readProgress)}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-[width] duration-150"
                      style={{ width: `${readProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            </aside>
          )}
        </div>
      </article>

      {/* Fullscreen Lightbox Modal for Photos & Videos */}
      {lightboxIndex !== null && allMedia[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between text-xs text-zinc-300">
              <span className="font-mono">
                {lightboxIndex + 1} / {allMedia.length}
              </span>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-white transition hover:bg-zinc-800 cursor-pointer"
              >
                {lang === "id" ? "Tutup (Esc)" : "Close (Esc)"}
              </button>
            </div>

            <div className="relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-black">
              {allMedia[lightboxIndex].type === "video" ? (
                <video
                  key={allMedia[lightboxIndex].url}
                  src={allMedia[lightboxIndex].url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[75vh] w-full object-contain"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={allMedia[lightboxIndex].url}
                  alt={allMedia[lightboxIndex].caption?.[lang] || post.title[lang]}
                  className="max-h-[75vh] w-auto object-contain"
                />
              )}

              {allMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + allMedia.length) % allMedia.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-zinc-950/75 p-2.5 text-white transition hover:bg-zinc-900 cursor-pointer"
                    aria-label="Previous media"
                  >
                    <ArrowLeftIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % allMedia.length)
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-zinc-950/75 p-2.5 text-white transition hover:bg-zinc-900 cursor-pointer"
                    aria-label="Next media"
                  >
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {allMedia[lightboxIndex].caption?.[lang] && (
              <p className="mt-3 text-center text-xs text-zinc-300">
                {allMedia[lightboxIndex].caption?.[lang]}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
