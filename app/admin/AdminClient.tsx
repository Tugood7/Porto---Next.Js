"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useApp } from "@/app/context/AppProviders";
import {
  AchievementItem,
  ExperienceItem,
  PortfolioData,
  Post,
  Project,
  ProjectCategory,
  SkillGroup,
} from "@/interfaces/post";
import { ArrowUpRightIcon } from "@/app/components/Icons";

type TabKey =
  | "profile"
  | "social"
  | "stats"
  | "projects"
  | "posts"
  | "experience"
  | "education"
  | "security";

const inputCls =
  "w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-400 dark:focus:bg-zinc-900";
const labelCls =
  "mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400";
const cardCls =
  "rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60";

interface AdminClientProps {
  initialData: PortfolioData;
  username: string;
}

export default function AdminClient({
  initialData,
  username,
}: AdminClientProps) {
  const router = useRouter();
  const { setPortfolio } = useApp();
  const [data, setData] = useState<PortfolioData>(initialData);
  const [activeTab, setActiveTab] = useState<TabKey>("profile");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Expanded accordion state for lists
  const [openProjectId, setOpenProjectId] = useState<string | null>(
    initialData.projects[0]?.id ?? null
  );
  const [openPostSlug, setOpenPostSlug] = useState<string | null>(
    initialData.posts[0]?.slug ?? null
  );
  const [openStatId, setOpenStatId] = useState<string | null>(
    initialData.profile.stats[0]?.id ?? null
  );

  // Security / Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newUsername, setNewUsername] = useState(username);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPass, setUpdatingPass] = useState(false);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const updateData = (updater: (prev: PortfolioData) => PortfolioData) => {
    setData((prev) => updater(prev));
    setDirty(true);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/portfolio", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        data?: PortfolioData;
        error?: string;
      };
      if (!res.ok) {
        showToast("error", json.error || "Gagal menyimpan perubahan.");
        return;
      }
      if (json.data) {
        setData(json.data);
        setPortfolio(json.data);
      }
      setDirty(false);
      router.refresh();
      showToast(
        "success",
        "Perubahan berhasil disimpan, diterjemahkan otomatis ke EN, & langsung live!"
      );
    } catch {
      showToast("error", "Gagal menghubungi server saat menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  };

  const handleFileUpload = async (
    key: string,
    file: File | undefined,
    onSuccess: (url: string, mediaType: "image" | "video") => void
  ) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        url?: string;
        mediaType?: "image" | "video" | "file";
        error?: string;
      };
      if (!res.ok || !json.url) {
        showToast("error", json.error || "Upload gagal.");
        return;
      }
      const detectedType: "image" | "video" =
        json.mediaType === "video" || file.type.startsWith("video/")
          ? "video"
          : "image";
      onSuccess(json.url, detectedType);
      showToast(
        "success",
        detectedType === "video"
          ? "Video berhasil diunggah! Klik Simpan untuk mempublikasikan."
          : "File berhasil diunggah! Klik Simpan untuk mempublikasikan."
      );
    } catch {
      showToast("error", "Gagal mengunggah file.");
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingPass(true);
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newUsername, newPassword }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        showToast("error", json.error || "Gagal mengubah password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      showToast("success", "Username & password admin berhasil diperbarui!");
    } catch {
      showToast("error", "Gagal menghubungi server.");
    } finally {
      setUpdatingPass(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as PortfolioData;
      if (!parsed.profile || !Array.isArray(parsed.projects)) {
        showToast("error", "Format JSON backup tidak valid.");
        return;
      }
      setData(parsed);
      setDirty(true);
      showToast("success", "Backup dimuat! Klik Simpan Semua untuk menerapkannya.");
    } catch {
      showToast("error", "Gagal membaca file JSON.");
    }
  };

  const handleResetDefaults = async () => {
    if (
      !window.confirm(
        "Reset seluruh konten portofolio ke data bawaan awal? Perubahan manual Anda akan tertimpa."
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/portfolio", { method: "DELETE" });
    const json = (await res.json()) as { data?: PortfolioData };
    if (res.ok && json.data) {
      setData(json.data);
      setPortfolio(json.data);
      setDirty(false);
      router.refresh();
      showToast("success", "Portofolio dikembalikan ke data bawaan.");
    }
  };

  const tabs: { key: TabKey; label: string; count?: number }[] = [
    { key: "profile", label: "Profil & Kontak" },
    { key: "social", label: "Sosial Media" },
    { key: "stats", label: "Statistik & Sertifikat", count: data.profile.stats.length },
    { key: "projects", label: "Proyek", count: data.projects.length },
    { key: "posts", label: "Artikel / Blog", count: data.posts.length },
    { key: "experience", label: "Pengalaman", count: data.experiences.length },
    { key: "education", label: "Pendidikan & Skills" },
    { key: "security", label: "Keamanan & Backup" },
  ];

  // Helpers for Projects CRUD
  const addProject = () => {
    const id = `project-${Date.now()}`;
    const next: Project = {
      id,
      title: { id: "Proyek Baru", en: "New Project" },
      subtitle: { id: "Ringkasan singkat proyek", en: "Short project subtitle" },
      description: { id: "Deskripsi lengkap proyek...", en: "Full project description..." },
      category: "Web",
      year: String(new Date().getFullYear()),
      badge: { id: "Baru", en: "New" },
      techStack: ["Next.js", "TypeScript"],
      highlights: { id: ["Fitur utama proyek"], en: ["Key project highlight"] },
      featured: false,
    };
    updateData((prev) => ({ ...prev, projects: [next, ...prev.projects] }));
    setOpenProjectId(id);
  };

  const addPost = () => {
    const slug = `artikel-baru-${Date.now()}`;
    const next: Post = {
      slug,
      title: { id: "Judul Artikel Baru", en: "New Article Title" },
      excerpt: { id: "Ringkasan singkat artikel...", en: "Short article excerpt..." },
      category: "IoT",
      date: new Date().toISOString().slice(0, 10),
      readTimeMinutes: 4,
      tags: ["IoT", "Engineering"],
      sections: [
        {
          heading: { id: "Pendahuluan", en: "Introduction" },
          paragraphs: {
            id: ["Tulis paragraf artikel Anda di sini..."],
            en: ["Write your article paragraph here..."],
          },
        },
      ],
    };
    updateData((prev) => ({ ...prev, posts: [next, ...prev.posts] }));
    setOpenPostSlug(slug);
  };

  const addExperience = (target: "experiences" | "organizations") => {
    const item: ExperienceItem = {
      id: `${target}-${Date.now()}`,
      role: { id: "Posisi Baru", en: "New Role" },
      organization: "Nama Instansi / Perusahaan",
      type: { id: "Penuh Waktu", en: "Full Time" },
      period: { id: "2026 – Sekarang", en: "2026 – Present" },
      current: false,
      points: { id: ["Tanggung jawab atau pencapaian utama"], en: ["Key responsibility or achievement"] },
    };
    updateData((prev) => ({ ...prev, [target]: [item, ...prev[target]] }));
  };

  const addAchievement = () => {
    const item: AchievementItem = {
      id: `ach-${Date.now()}`,
      title: { id: "Penghargaan / Sertifikasi Baru", en: "New Award / Certification" },
      issuer: "Penyelenggara",
      year: String(new Date().getFullYear()),
      category: { id: "Sertifikasi", en: "Certification" },
      description: { id: "Deskripsi singkat pencapaian...", en: "Short achievement description..." },
    };
    updateData((prev) => ({ ...prev, achievements: [item, ...prev.achievements] }));
  };

  const addSkillGroup = () => {
    const item: SkillGroup = {
      id: `skill-${Date.now()}`,
      title: { id: "Kategori Baru", en: "New Category" },
      skills: ["Skill 1", "Skill 2"],
    };
    updateData((prev) => ({ ...prev, skillGroups: [...prev.skillGroups, item] }));
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Top Action Bar */}
      <div className="sticky top-16 z-30 mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white/95 px-5 py-3.5 shadow-xs backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-zinc-950 sm:text-lg dark:text-white">
              Admin Panel Portofolio
            </h1>
            {dirty && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                Belum disimpan
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Login sebagai <strong className="font-mono">{username}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <span>Lihat Web</span>
            <ArrowUpRightIcon className="h-3.5 w-3.5" />
          </Link>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-60 cursor-pointer dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          >
            {saving ? "Menyimpan..." : "Simpan Semua Perubahan"}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 transition hover:bg-red-100 cursor-pointer dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          >
            Keluar
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`mb-5 rounded-xl border px-4 py-3 text-sm font-medium ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
              : "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-1.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                    active
                      ? "bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-900"
                      : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROFILE & CONTACT */}
      {activeTab === "profile" && (
        <div className="space-y-5">
          <div className={cardCls}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Identitas & Foto Profil (Hero, Navbar, Lanyard 3D & About)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Nama Lengkap</label>
                <input
                  className={inputCls}
                  value={data.profile.name}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, name: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Nama Singkat (Navbar Atas)</label>
                <input
                  className={inputCls}
                  value={data.profile.shortName}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, shortName: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Headline / Peran</label>
                <input
                  className={inputCls}
                  value={data.profile.headline.id}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: {
                        ...p.profile,
                        headline: { id: e.target.value, en: e.target.value },
                      },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Status Ketersediaan</label>
                <input
                  className={inputCls}
                  value={data.profile.availability.id}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: {
                        ...p.profile,
                        availability: {
                          id: e.target.value,
                          en: e.target.value,
                        },
                      },
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Foto Profil / Lanyard (URL atau Upload)</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className={`${inputCls} flex-1`}
                    value={data.profile.profileImage || "/profile-cutout.png"}
                    onChange={(e) =>
                      updateData((p) => ({
                        ...p,
                        profile: { ...p.profile, profileImage: e.target.value },
                      }))
                    }
                  />
                  <label className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                    {uploadingKey === "profileImage" ? "Mengunggah..." : "Upload Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleFileUpload("profileImage", e.target.files?.[0], (url) =>
                          updateData((p) => ({
                            ...p,
                            profile: { ...p.profile, profileImage: url },
                          }))
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Contact Person
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Email</label>
                <input
                  className={inputCls}
                  value={data.profile.email}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, email: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Lokasi</label>
                <input
                  className={inputCls}
                  value={data.profile.location}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, location: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Nomor Telepon / WhatsApp (Tampilan)</label>
                <input
                  className={inputCls}
                  value={data.profile.phone}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, phone: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>URL WhatsApp (wa.me/...)</label>
                <input
                  className={inputCls}
                  value={data.profile.whatsappUrl}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: { ...p.profile, whatsappUrl: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
          </div>

          <div className={cardCls}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Ringkasan & Bio
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className={labelCls}>Ringkasan Hero</label>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={data.profile.summary.id}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: {
                        ...p.profile,
                        summary: { id: e.target.value, en: e.target.value },
                      },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Bio Lengkap (Halaman Tentang)</label>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={data.profile.aboutExtended.id}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      profile: {
                        ...p.profile,
                        aboutExtended: {
                          id: e.target.value,
                          en: e.target.value,
                        },
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SOCIAL MEDIA */}
      {activeTab === "social" && (
        <div className={cardCls}>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
            Akun Sosial Media
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls}>Instagram Handle</label>
              <input
                className={inputCls}
                value={data.profile.instagramHandle}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, instagramHandle: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Instagram URL</label>
              <input
                className={inputCls}
                value={data.profile.instagramUrl}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, instagramUrl: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Facebook Handle</label>
              <input
                className={inputCls}
                value={data.profile.facebookHandle}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, facebookHandle: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Facebook URL</label>
              <input
                className={inputCls}
                value={data.profile.facebookUrl}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, facebookUrl: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Threads Handle</label>
              <input
                className={inputCls}
                value={data.profile.threadsHandle}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, threadsHandle: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>Threads URL</label>
              <input
                className={inputCls}
                value={data.profile.threadsUrl}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, threadsUrl: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>LinkedIn Nama</label>
              <input
                className={inputCls}
                value={data.profile.linkedinName}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, linkedinName: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>LinkedIn URL</label>
              <input
                className={inputCls}
                value={data.profile.linkedinUrl}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, linkedinUrl: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>GitHub Username</label>
              <input
                className={inputCls}
                value={data.profile.githubUsername}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, githubUsername: e.target.value },
                  }))
                }
              />
            </div>
            <div>
              <label className={labelCls}>GitHub URL</label>
              <input
                className={inputCls}
                value={data.profile.githubUrl}
                onChange={(e) =>
                  updateData((p) => ({
                    ...p,
                    profile: { ...p.profile, githubUrl: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: STATS & CERTIFICATES */}
      {activeTab === "stats" && (
        <div className="space-y-4">
          {data.profile.stats.map((stat, idx) => {
            const isOpen = openStatId === stat.id;
            return (
              <div key={stat.id} className={cardCls}>
                <button
                  type="button"
                  onClick={() => setOpenStatId(isOpen ? null : stat.id)}
                  className="flex w-full items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <span className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {stat.value}
                    </span>{" "}
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      — {stat.label.id}
                    </span>
                  </div>
                  <span className="text-xs text-zinc-400">
                    {isOpen ? "Tutup ▲" : "Edit ▼"}
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className={labelCls}>Angka / Nilai Kartu</label>
                        <input
                          className={inputCls}
                          value={stat.value}
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = { ...stat, value: e.target.value };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Label Kartu</label>
                        <input
                          className={inputCls}
                          value={stat.label.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = {
                                ...stat,
                                label: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className={labelCls}>Judul Pop-up</label>
                        <input
                          className={inputCls}
                          value={stat.title.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = {
                                ...stat,
                                title: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Penerbit / Instansi</label>
                        <input
                          className={inputCls}
                          value={stat.issuer}
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = { ...stat, issuer: e.target.value };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Periode / Tanggal</label>
                        <input
                          className={inputCls}
                          value={stat.period}
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = { ...stat, period: e.target.value };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Deskripsi</label>
                      <textarea
                        rows={3}
                        className={inputCls}
                        value={stat.description.id}
                        onChange={(e) =>
                          updateData((p) => {
                            const stats = [...p.profile.stats];
                            stats[idx] = {
                              ...stat,
                              description: {
                                id: e.target.value,
                                en: e.target.value,
                              },
                            };
                            return { ...p, profile: { ...p.profile, stats } };
                          })
                        }
                      />
                    </div>

                    {/* PDF Certificate URL */}
                    <div>
                      <label className={labelCls}>Link PDF Sertifikat Asli (opsional)</label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          className={`${inputCls} flex-1`}
                          value={stat.certificateUrl || ""}
                          placeholder="/certificates/... atau https://..."
                          onChange={(e) =>
                            updateData((p) => {
                              const stats = [...p.profile.stats];
                              stats[idx] = {
                                ...stat,
                                certificateUrl: e.target.value || undefined,
                              };
                              return { ...p, profile: { ...p.profile, stats } };
                            })
                          }
                        />
                        <label className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                          {uploadingKey === `stat-pdf-${stat.id}`
                            ? "Mengunggah..."
                            : "Upload PDF"}
                          <input
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            onChange={(e) =>
                              handleFileUpload(
                                `stat-pdf-${stat.id}`,
                                e.target.files?.[0],
                                (url) =>
                                  updateData((p) => {
                                    const stats = [...p.profile.stats];
                                    stats[idx] = { ...stat, certificateUrl: url };
                                    return {
                                      ...p,
                                      profile: { ...p.profile, stats },
                                    };
                                  })
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>

                    {/* Gallery Images */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <label className={labelCls}>
                          Galeri Foto / Sertifikat di Pop-up ({stat.certificateImages?.length ?? 0})
                        </label>
                        <label className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 cursor-pointer dark:bg-emerald-500/15 dark:text-emerald-300">
                          {uploadingKey === `stat-img-${stat.id}`
                            ? "Mengunggah..."
                            : "+ Upload Foto Baru"}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) =>
                              handleFileUpload(
                                `stat-img-${stat.id}`,
                                e.target.files?.[0],
                                (url) =>
                                  updateData((p) => {
                                    const stats = [...p.profile.stats];
                                    const imgs = [...(stat.certificateImages ?? [])];
                                    imgs.push({
                                      src: url,
                                      label: { id: "Foto Baru", en: "New Photo" },
                                    });
                                    stats[idx] = { ...stat, certificateImages: imgs };
                                    return {
                                      ...p,
                                      profile: { ...p.profile, stats },
                                    };
                                  })
                              )
                            }
                          />
                        </label>
                      </div>

                      <div className="space-y-2">
                        {(stat.certificateImages ?? []).map((img, iIdx) => (
                          <div
                            key={`${img.src}-${iIdx}`}
                            className="grid items-center gap-2 rounded-xl border border-zinc-200/80 p-2.5 sm:grid-cols-12 dark:border-zinc-800"
                          >
                            <input
                              className={`${inputCls} sm:col-span-5`}
                              value={img.label.id}
                              placeholder="Keterangan Foto"
                              onChange={(e) =>
                                updateData((p) => {
                                  const stats = [...p.profile.stats];
                                  const imgs = [...(stat.certificateImages ?? [])];
                                  imgs[iIdx] = {
                                    ...img,
                                    label: { id: e.target.value, en: e.target.value },
                                  };
                                  stats[idx] = { ...stat, certificateImages: imgs };
                                  return { ...p, profile: { ...p.profile, stats } };
                                })
                              }
                            />
                            <input
                              className={`${inputCls} sm:col-span-6`}
                              value={img.src}
                              onChange={(e) =>
                                updateData((p) => {
                                  const stats = [...p.profile.stats];
                                  const imgs = [...(stat.certificateImages ?? [])];
                                  imgs[iIdx] = { ...img, src: e.target.value };
                                  stats[idx] = { ...stat, certificateImages: imgs };
                                  return { ...p, profile: { ...p.profile, stats } };
                                })
                              }
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateData((p) => {
                                  const stats = [...p.profile.stats];
                                  const imgs = (stat.certificateImages ?? []).filter(
                                    (_, k) => k !== iIdx
                                  );
                                  stats[idx] = { ...stat, certificateImages: imgs };
                                  return { ...p, profile: { ...p.profile, stats } };
                                })
                              }
                              className="rounded-lg bg-red-50 px-2 py-2 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                            >
                              Hapus
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: PROJECTS */}
      {activeTab === "projects" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Total <strong>{data.projects.length}</strong> proyek (yang ditandai{" "}
              <em>Featured</em> muncul di Beranda).
            </p>
            <button
              type="button"
              onClick={addProject}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer dark:bg-white dark:text-zinc-950"
            >
              + Tambah Proyek Baru
            </button>
          </div>

          {data.projects.map((project, idx) => {
            const isOpen = openProjectId === project.id;
            return (
              <div key={project.id} className={cardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenProjectId(isOpen ? null : project.id)}
                    className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {project.category}
                    </span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {project.title.id}
                    </span>
                    {project.featured && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Featured
                      </span>
                    )}
                  </button>
                  <div className="flex items-center gap-1.5">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateData((p) => {
                            const list = [...p.projects];
                            [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
                            return { ...p, projects: list };
                          })
                        }
                        className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:text-zinc-300"
                        title="Pindah ke atas"
                      >
                        ↑
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setOpenProjectId(isOpen ? null : project.id)}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:text-zinc-300"
                    >
                      {isOpen ? "Tutup" : "Edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm(`Hapus proyek "${project.title.id}"?`)) return;
                        updateData((p) => ({
                          ...p,
                          projects: p.projects.filter((_, k) => k !== idx),
                        }));
                      }}
                      className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelCls}>Judul Proyek</label>
                        <input
                          className={inputCls}
                          value={project.title.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                title: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Subjudul</label>
                        <input
                          className={inputCls}
                          value={project.subtitle.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                subtitle: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label className={labelCls}>Kategori</label>
                        <select
                          className={inputCls}
                          value={project.category}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                category: e.target.value as ProjectCategory,
                              };
                              return { ...p, projects: list };
                            })
                          }
                        >
                          <option value="IoT">IoT</option>
                          <option value="Web">Web</option>
                          <option value="AI">AI</option>
                          <option value="Networking">Networking</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Tahun</label>
                        <input
                          className={inputCls}
                          value={project.year}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = { ...project, year: e.target.value };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Badge (ID)</label>
                        <input
                          className={inputCls}
                          value={project.badge?.id || ""}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                badge: {
                                  id: e.target.value,
                                  en: project.badge?.en || e.target.value,
                                },
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                      <div className="flex items-end pb-2">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 cursor-pointer dark:text-zinc-300">
                          <input
                            type="checkbox"
                            checked={Boolean(project.featured)}
                            onChange={(e) =>
                              updateData((p) => {
                                const list = [...p.projects];
                                list[idx] = {
                                  ...project,
                                  featured: e.target.checked,
                                };
                                return { ...p, projects: list };
                              })
                            }
                            className="h-4 w-4 rounded accent-emerald-600"
                          />
                          <span>Tampilkan di Beranda (Featured)</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label className={labelCls}>Deskripsi</label>
                      <textarea
                        rows={3}
                        className={inputCls}
                        value={project.description.id}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p.projects];
                            list[idx] = {
                              ...project,
                              description: {
                                id: e.target.value,
                                en: e.target.value,
                              },
                            };
                            return { ...p, projects: list };
                          })
                        }
                      />
                    </div>

                    <div>
                      <label className={labelCls}>
                        Poin Sorotan (1 baris = 1 poin)
                      </label>
                      <textarea
                        rows={3}
                        className={inputCls}
                        value={project.highlights.id.join("\n")}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p.projects];
                            const lines = e.target.value.split("\n");
                            list[idx] = {
                              ...project,
                              highlights: {
                                id: lines,
                                en: lines,
                              },
                            };
                            return { ...p, projects: list };
                          })
                        }
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className={labelCls}>Tech Stack (pisahkan koma)</label>
                        <input
                          className={inputCls}
                          value={project.techStack.join(", ")}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                techStack: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Link GitHub</label>
                        <input
                          className={inputCls}
                          value={project.githubUrl || ""}
                          placeholder="https://github.com/..."
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                githubUrl: e.target.value || undefined,
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Link Live / Demo</label>
                        <input
                          className={inputCls}
                          value={project.liveUrl || ""}
                          placeholder="https://..."
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                liveUrl: e.target.value || undefined,
                              };
                              return { ...p, projects: list };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className={labelCls}>Foto Proyek (URL atau Upload)</label>
                        <div className="flex flex-wrap gap-2">
                          <input
                            className={`${inputCls} flex-1`}
                            value={project.image || ""}
                            placeholder="/projects/... atau upload baru"
                            onChange={(e) =>
                              updateData((p) => {
                                const list = [...p.projects];
                                list[idx] = {
                                  ...project,
                                  image: e.target.value || undefined,
                                };
                                return { ...p, projects: list };
                              })
                            }
                          />
                          <label className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                            {uploadingKey === `proj-${project.id}`
                              ? "Mengunggah..."
                              : "Upload Foto"}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleFileUpload(
                                  `proj-${project.id}`,
                                  e.target.files?.[0],
                                  (url) =>
                                    updateData((p) => {
                                      const list = [...p.projects];
                                      list[idx] = { ...project, image: url };
                                      return { ...p, projects: list };
                                    })
                                )
                              }
                            />
                          </label>
                        </div>
                      </div>
                      <div>
                        <label className={labelCls}>Mode Tampilan Foto</label>
                        <select
                          className={inputCls}
                          value={project.imageFit || "cover"}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.projects];
                              list[idx] = {
                                ...project,
                                imageFit: e.target.value as "cover" | "contain",
                              };
                              return { ...p, projects: list };
                            })
                          }
                        >
                          <option value="cover">Cover (Penuh)</option>
                          <option value="contain">Contain (Utuh / Diagram)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: BLOG POSTS */}
      {activeTab === "posts" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Total <strong>{data.posts.length}</strong> artikel blog.
            </p>
            <button
              type="button"
              onClick={addPost}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer dark:bg-white dark:text-zinc-950"
            >
              + Tambah Artikel Baru
            </button>
          </div>

          {data.posts.map((post, idx) => {
            const isOpen = openPostSlug === post.slug;
            return (
              <div key={post.slug} className={cardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenPostSlug(isOpen ? null : post.slug)}
                    className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                  >
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                      {post.category}
                    </span>
                    <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {post.title.id}
                    </span>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOpenPostSlug(isOpen ? null : post.slug)}
                      className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100 cursor-pointer dark:border-zinc-700 dark:text-zinc-300"
                    >
                      {isOpen ? "Tutup" : "Edit"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm(`Hapus artikel "${post.title.id}"?`)) return;
                        updateData((p) => ({
                          ...p,
                          posts: p.posts.filter((_, k) => k !== idx),
                        }));
                      }}
                      className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className={labelCls}>Slug URL (/blog/slug)</label>
                        <input
                          className={inputCls}
                          value={post.slug}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              const nextSlug = e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9-]/g, "-");
                              list[idx] = { ...post, slug: nextSlug };
                              setOpenPostSlug(nextSlug);
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Kategori</label>
                        <select
                          className={inputCls}
                          value={post.category}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                category: e.target.value as Post["category"],
                              };
                              return { ...p, posts: list };
                            })
                          }
                        >
                          <option value="IoT">IoT</option>
                          <option value="Web">Web</option>
                          <option value="AI">AI</option>
                          <option value="Networking">Networking</option>
                          <option value="Education">Education</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>Tanggal (YYYY-MM-DD)</label>
                        <input
                          type="date"
                          className={inputCls}
                          value={post.date}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = { ...post, date: e.target.value };
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className={labelCls}>Judul Artikel</label>
                        <input
                          className={inputCls}
                          value={post.title.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                title: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Ringkasan Artikel</label>
                        <textarea
                          rows={2}
                          className={inputCls}
                          value={post.excerpt.id}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                excerpt: { id: e.target.value, en: e.target.value },
                              };
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelCls}>Tags (pisahkan koma)</label>
                        <input
                          className={inputCls}
                          value={post.tags.join(", ")}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                tags: e.target.value
                                  .split(",")
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              };
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                      <div>
                        <label className={labelCls}>Estimasi Baca (menit)</label>
                        <input
                          type="number"
                          min={1}
                          className={inputCls}
                          value={post.readTimeMinutes}
                          onChange={(e) =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                readTimeMinutes: Number(e.target.value) || 3,
                              };
                              return { ...p, posts: list };
                            })
                          }
                        />
                      </div>
                    </div>

                    {/* Cover Media (Foto / Video) */}
                    <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                            Cover Media Artikel (Foto / Gambar / Video)
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Tampil di kartu Blog & bagian atas artikel (JPG, PNG, WebP, GIF, MP4, WebM, MOV — maks 95MB untuk video).
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 cursor-pointer dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400">
                            {uploadingKey === `post-cover-${idx}`
                              ? "Mengunggah..."
                              : "Upload Foto / Video"}
                            <input
                              type="file"
                              accept="image/*,video/mp4,video/webm,video/quicktime"
                              className="hidden"
                              onChange={(e) =>
                                handleFileUpload(
                                  `post-cover-${idx}`,
                                  e.target.files?.[0],
                                  (url, mediaType) =>
                                    updateData((p) => {
                                      const list = [...p.posts];
                                      list[idx] = {
                                        ...post,
                                        coverMedia: {
                                          type: mediaType,
                                          url,
                                          caption: post.coverMedia?.caption ?? {
                                            id: "",
                                            en: "",
                                          },
                                        },
                                      };
                                      return { ...p, posts: list };
                                    })
                                )
                              }
                            />
                          </label>
                          {post.coverMedia?.url && (
                            <button
                              type="button"
                              onClick={() =>
                                updateData((p) => {
                                  const list = [...p.posts];
                                  list[idx] = { ...post, coverMedia: undefined };
                                  return { ...p, posts: list };
                                })
                              }
                              className="rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                            >
                              Hapus Cover
                            </button>
                          )}
                        </div>
                      </div>

                      {post.coverMedia?.url && (
                        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
                          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-black/5 dark:border-zinc-800 dark:bg-black/40">
                            {post.coverMedia.type === "video" ? (
                              <video
                                src={post.coverMedia.url}
                                controls
                                className="h-28 w-full object-cover"
                              />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={post.coverMedia.url}
                                alt="Cover preview"
                                className="h-28 w-full object-cover"
                              />
                            )}
                          </div>
                          <div className="space-y-2">
                            <div className="grid gap-2 sm:grid-cols-[120px_1fr]">
                              <select
                                className={inputCls}
                                value={post.coverMedia.type}
                                onChange={(e) =>
                                  updateData((p) => {
                                    const list = [...p.posts];
                                    list[idx] = {
                                      ...post,
                                      coverMedia: {
                                        ...post.coverMedia!,
                                        type: e.target.value as "image" | "video",
                                      },
                                    };
                                    return { ...p, posts: list };
                                  })
                                }
                              >
                                <option value="image">Foto / Gambar</option>
                                <option value="video">Video</option>
                              </select>
                              <input
                                className={inputCls}
                                placeholder="URL Media (/api/uploads/...)"
                                value={post.coverMedia.url}
                                onChange={(e) =>
                                  updateData((p) => {
                                    const list = [...p.posts];
                                    list[idx] = {
                                      ...post,
                                      coverMedia: {
                                        ...post.coverMedia!,
                                        url: e.target.value,
                                      },
                                    };
                                    return { ...p, posts: list };
                                  })
                                }
                              />
                            </div>
                            <input
                              className={inputCls}
                              placeholder="Keterangan media (opsional)"
                              value={post.coverMedia.caption?.id || ""}
                              onChange={(e) =>
                                updateData((p) => {
                                  const list = [...p.posts];
                                  list[idx] = {
                                    ...post,
                                    coverMedia: {
                                      ...post.coverMedia!,
                                      caption: {
                                        id: e.target.value,
                                        en: e.target.value,
                                      },
                                    },
                                  };
                                  return { ...p, posts: list };
                                })
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Sections */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          Isi Bagian Artikel ({post.sections.length})
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            updateData((p) => {
                              const list = [...p.posts];
                              list[idx] = {
                                ...post,
                                sections: [
                                  ...post.sections,
                                  {
                                    heading: { id: "Subjudul Baru", en: "New Section" },
                                    paragraphs: { id: [""], en: [""] },
                                  },
                                ],
                              };
                              return { ...p, posts: list };
                            })
                          }
                          className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 cursor-pointer dark:bg-emerald-500/15 dark:text-emerald-300"
                        >
                          + Tambah Bagian
                        </button>
                      </div>

                      {post.sections.map((sec, sIdx) => (
                        <div
                          key={sIdx}
                          className="space-y-2.5 rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-800"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                              Bagian #{sIdx + 1}
                            </span>
                            <div className="flex items-center gap-2">
                              <label className="rounded-lg bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-300">
                                {uploadingKey === `post-sec-${idx}-${sIdx}`
                                  ? "Mengunggah..."
                                  : sec.media?.url
                                    ? "Ganti Foto / Video"
                                    : "+ Upload Foto / Video"}
                                <input
                                  type="file"
                                  accept="image/*,video/mp4,video/webm,video/quicktime"
                                  className="hidden"
                                  onChange={(e) =>
                                    handleFileUpload(
                                      `post-sec-${idx}-${sIdx}`,
                                      e.target.files?.[0],
                                      (url, mediaType) =>
                                        updateData((p) => {
                                          const list = [...p.posts];
                                          const sections = [...post.sections];
                                          sections[sIdx] = {
                                            ...sec,
                                            media: {
                                              type: mediaType,
                                              url,
                                              caption: sec.media?.caption ?? {
                                                id: "",
                                                en: "",
                                              },
                                            },
                                          };
                                          list[idx] = { ...post, sections };
                                          return { ...p, posts: list };
                                        })
                                    )
                                  }
                                />
                              </label>
                              {post.sections.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateData((p) => {
                                      const list = [...p.posts];
                                      list[idx] = {
                                        ...post,
                                        sections: post.sections.filter(
                                          (_, i) => i !== sIdx
                                        ),
                                      };
                                      return { ...p, posts: list };
                                    })
                                  }
                                  className="rounded-lg bg-red-50 px-2 py-1 text-[11px] font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                                >
                                  Hapus
                                </button>
                              )}
                            </div>
                          </div>
                          <input
                            className={inputCls}
                            placeholder="Subjudul Bagian"
                            value={sec.heading?.id || ""}
                            onChange={(e) =>
                              updateData((p) => {
                                const list = [...p.posts];
                                const sections = [...post.sections];
                                sections[sIdx] = {
                                  ...sec,
                                  heading: {
                                    id: e.target.value,
                                    en: e.target.value,
                                  },
                                };
                                list[idx] = { ...post, sections };
                                return { ...p, posts: list };
                              })
                            }
                          />
                          <textarea
                            rows={4}
                            className={inputCls}
                            placeholder="Isi paragraf (pisahkan baris kosong untuk paragraf baru)"
                            value={sec.paragraphs.id.join("\n\n")}
                            onChange={(e) =>
                              updateData((p) => {
                                const list = [...p.posts];
                                const sections = [...post.sections];
                                const parts = e.target.value.split(/\n\n+/);
                                sections[sIdx] = {
                                  ...sec,
                                  paragraphs: {
                                    id: parts,
                                    en: parts,
                                  },
                                };
                                list[idx] = { ...post, sections };
                                return { ...p, posts: list };
                              })
                            }
                          />

                          {/* Section Media Preview & Caption */}
                          {sec.media?.url && (
                            <div className="grid gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-2.5 sm:grid-cols-[140px_1fr] dark:border-zinc-800 dark:bg-zinc-950/60">
                              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-black/5 dark:border-zinc-800">
                                {sec.media.type === "video" ? (
                                  <video
                                    src={sec.media.url}
                                    controls
                                    className="h-24 w-full object-cover"
                                  />
                                ) : (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={sec.media.url}
                                    alt="Section media preview"
                                    className="h-24 w-full object-cover"
                                  />
                                )}
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                    {sec.media.type === "video" ? "Video" : "Foto"} · {sec.media.url}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateData((p) => {
                                        const list = [...p.posts];
                                        const sections = [...post.sections];
                                        sections[sIdx] = { ...sec, media: undefined };
                                        list[idx] = { ...post, sections };
                                        return { ...p, posts: list };
                                      })
                                    }
                                    className="shrink-0 rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                                  >
                                    Hapus Media
                                  </button>
                                </div>
                                <input
                                  className={inputCls}
                                  placeholder="Keterangan foto/video (opsional)"
                                  value={sec.media.caption?.id || ""}
                                  onChange={(e) =>
                                    updateData((p) => {
                                      const list = [...p.posts];
                                      const sections = [...post.sections];
                                      sections[sIdx] = {
                                        ...sec,
                                        media: {
                                          ...sec.media!,
                                          caption: {
                                            id: e.target.value,
                                            en: e.target.value,
                                          },
                                        },
                                      };
                                      list[idx] = { ...post, sections };
                                      return { ...p, posts: list };
                                    })
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Galeri Foto & Video Artikel */}
                    <div className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                            Galeri Dokumentasi Artikel ({post.gallery?.length ?? 0})
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            Tambahkan beberapa foto atau video tambahan — pengunjung dapat klik untuk memperbesar (Lightbox).
                          </p>
                        </div>
                        <label className="inline-flex items-center rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 cursor-pointer dark:bg-white dark:text-zinc-950 dark:hover:bg-emerald-400">
                          {uploadingKey === `post-gallery-${idx}`
                            ? "Mengunggah..."
                            : "+ Tambah Foto / Video"}
                          <input
                            type="file"
                            accept="image/*,video/mp4,video/webm,video/quicktime"
                            className="hidden"
                            onChange={(e) =>
                              handleFileUpload(
                                `post-gallery-${idx}`,
                                e.target.files?.[0],
                                (url, mediaType) =>
                                  updateData((p) => {
                                    const list = [...p.posts];
                                    const gallery = [...(post.gallery ?? [])];
                                    gallery.push({
                                      type: mediaType,
                                      url,
                                      caption: { id: "", en: "" },
                                    });
                                    list[idx] = { ...post, gallery };
                                    return { ...p, posts: list };
                                  })
                              )
                            }
                          />
                        </label>
                      </div>

                      {(post.gallery?.length ?? 0) > 0 && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {(post.gallery ?? []).map((item, gIdx) => (
                            <div
                              key={`${item.url}-${gIdx}`}
                              className="space-y-2 rounded-xl border border-zinc-200/80 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60"
                            >
                              <div className="relative overflow-hidden rounded-lg border border-zinc-200 bg-black/5 dark:border-zinc-800">
                                {item.type === "video" ? (
                                  <video
                                    src={item.url}
                                    controls
                                    className="h-32 w-full object-cover"
                                  />
                                ) : (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.url}
                                    alt={`Gallery ${gIdx + 1}`}
                                    className="h-32 w-full object-cover"
                                  />
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateData((p) => {
                                      const list = [...p.posts];
                                      list[idx] = {
                                        ...post,
                                        gallery: (post.gallery ?? []).filter(
                                          (_, i) => i !== gIdx
                                        ),
                                      };
                                      return { ...p, posts: list };
                                    })
                                  }
                                  className="absolute right-2 top-2 rounded-lg bg-red-600/90 px-2 py-0.5 text-[11px] font-medium text-white cursor-pointer hover:bg-red-700"
                                >
                                  Hapus
                                </button>
                              </div>
                              <input
                                className={inputCls}
                                placeholder="Keterangan foto/video (opsional)"
                                value={item.caption?.id || ""}
                                onChange={(e) =>
                                  updateData((p) => {
                                    const list = [...p.posts];
                                    const gallery = [...(post.gallery ?? [])];
                                    gallery[gIdx] = {
                                      ...item,
                                      caption: {
                                        id: e.target.value,
                                        en: e.target.value,
                                      },
                                    };
                                    list[idx] = { ...post, gallery };
                                    return { ...p, posts: list };
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 6: EXPERIENCE & ORGANIZATIONS */}
      {activeTab === "experience" && (
        <div className="space-y-6">
          {(["experiences", "organizations"] as const).map((groupKey) => (
            <div key={groupKey} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                  {groupKey === "experiences"
                    ? "Pengalaman Kerja & Mengajar"
                    : "Organisasi & Kepanitiaan"}
                </h2>
                <button
                  type="button"
                  onClick={() => addExperience(groupKey)}
                  className="rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 cursor-pointer dark:bg-white dark:text-zinc-950"
                >
                  + Tambah
                </button>
              </div>

              {data[groupKey].map((item, idx) => (
                <div key={item.id} className={`${cardCls} space-y-3`}>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className={labelCls}>Jabatan / Peran</label>
                      <input
                        className={inputCls}
                        value={item.role.id}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p[groupKey]];
                            list[idx] = {
                              ...item,
                              role: { id: e.target.value, en: e.target.value },
                            };
                            return { ...p, [groupKey]: list };
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Instansi / Organisasi</label>
                      <input
                        className={inputCls}
                        value={item.organization}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p[groupKey]];
                            list[idx] = { ...item, organization: e.target.value };
                            return { ...p, [groupKey]: list };
                          })
                        }
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Periode</label>
                      <input
                        className={inputCls}
                        value={item.period.id}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p[groupKey]];
                            list[idx] = {
                              ...item,
                              period: {
                                id: e.target.value,
                                en: e.target.value,
                              },
                            };
                            return { ...p, [groupKey]: list };
                          })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Poin Tugas (1 baris = 1 poin)</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={item.points.id.join("\n")}
                      onChange={(e) =>
                        updateData((p) => {
                          const list = [...p[groupKey]];
                          const lines = e.target.value.split("\n");
                          list[idx] = {
                            ...item,
                            points: {
                              id: lines,
                              en: lines,
                            },
                          };
                          return { ...p, [groupKey]: list };
                        })
                      }
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-600 cursor-pointer dark:text-zinc-400">
                      <input
                        type="checkbox"
                        checked={Boolean(item.current)}
                        onChange={(e) =>
                          updateData((p) => {
                            const list = [...p[groupKey]];
                            list[idx] = { ...item, current: e.target.checked };
                            return { ...p, [groupKey]: list };
                          })
                        }
                        className="h-4 w-4 rounded accent-emerald-600"
                      />
                      <span>Masih Aktif (Badge Aktif)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        updateData((p) => ({
                          ...p,
                          [groupKey]: p[groupKey].filter((_, k) => k !== idx),
                        }))
                      }
                      className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: EDUCATION, ACHIEVEMENTS & SKILLS */}
      {activeTab === "education" && (
        <div className="space-y-6">
          <div className={cardCls}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Pendidikan
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Universitas / Institusi</label>
                <input
                  className={inputCls}
                  value={data.education.institution}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      education: { ...p.education, institution: e.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <label className={labelCls}>IPK / GPA</label>
                <input
                  className={inputCls}
                  value={data.education.gpa}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      education: { ...p.education, gpa: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Gelar / Program Studi</label>
                <input
                  className={inputCls}
                  value={data.education.degree.id}
                  onChange={(e) =>
                    updateData((p) => ({
                      ...p,
                      education: {
                        ...p.education,
                        degree: { id: e.target.value, en: e.target.value },
                      },
                    }))
                  }
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Penghargaan & Sertifikasi ({data.achievements.length})
              </h2>
              <button
                type="button"
                onClick={addAchievement}
                className="rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer dark:bg-white dark:text-zinc-950"
              >
                + Tambah Penghargaan
              </button>
            </div>
            {data.achievements.map((ach, idx) => (
              <div key={ach.id} className={`${cardCls} space-y-3`}>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Judul (ID)</label>
                    <input
                      className={inputCls}
                      value={ach.title.id}
                      onChange={(e) =>
                        updateData((p) => {
                          const list = [...p.achievements];
                          list[idx] = {
                            ...ach,
                            title: { ...ach.title, id: e.target.value },
                          };
                          return { ...p, achievements: list };
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Tahun</label>
                    <input
                      className={inputCls}
                      value={ach.year}
                      onChange={(e) =>
                        updateData((p) => {
                          const list = [...p.achievements];
                          list[idx] = { ...ach, year: e.target.value };
                          return { ...p, achievements: list };
                        })
                      }
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateData((p) => ({
                        ...p,
                        achievements: p.achievements.filter((_, k) => k !== idx),
                      }))
                    }
                    className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
                Kategori Skills ({data.skillGroups.length})
              </h2>
              <button
                type="button"
                onClick={addSkillGroup}
                className="rounded-xl bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer dark:bg-white dark:text-zinc-950"
              >
                + Tambah Kategori Skill
              </button>
            </div>
            {data.skillGroups.map((group, idx) => (
              <div key={group.id} className={`${cardCls} space-y-3`}>
                <div>
                  <label className={labelCls}>Nama Kategori</label>
                  <input
                    className={inputCls}
                    value={group.title.id}
                    onChange={(e) =>
                      updateData((p) => {
                        const list = [...p.skillGroups];
                        list[idx] = {
                          ...group,
                          title: { id: e.target.value, en: e.target.value },
                        };
                        return { ...p, skillGroups: list };
                      })
                    }
                  />
                </div>
                <div>
                  <label className={labelCls}>Daftar Skill (pisahkan dengan koma)</label>
                  <input
                    className={inputCls}
                    value={group.skills.join(", ")}
                    onChange={(e) =>
                      updateData((p) => {
                        const list = [...p.skillGroups];
                        list[idx] = {
                          ...group,
                          skills: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        };
                        return { ...p, skillGroups: list };
                      })
                    }
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateData((p) => ({
                        ...p,
                        skillGroups: p.skillGroups.filter((_, k) => k !== idx),
                      }))
                    }
                    className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 cursor-pointer dark:bg-red-500/10 dark:text-red-400"
                  >
                    Hapus Kategori
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 8: SECURITY & BACKUP */}
      {activeTab === "security" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={handlePasswordChange} className={`${cardCls} space-y-4`}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Ubah Username & Password Admin
            </h2>
            <div>
              <label className={labelCls}>Username Baru</label>
              <input
                className={inputCls}
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Password Saat Ini</label>
              <input
                type="password"
                required
                className={inputCls}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>Password Baru (min. 6 karakter)</label>
              <input
                type="password"
                required
                minLength={6}
                className={inputCls}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={updatingPass}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-60 cursor-pointer dark:bg-emerald-500 dark:text-zinc-950"
            >
              {updatingPass ? "Menyimpan..." : "Simpan Password Baru"}
            </button>
          </form>

          <div className={`${cardCls} space-y-4`}>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
              Backup & Reset Data
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              Semua perubahan disimpan secara permanen di server (<code>storage/portfolio-data.json</code>). Anda dapat mengunduh cadangan JSON kapan saja.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Download Backup JSON
              </button>
              <label className="rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800">
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => handleImportJson(e.target.files?.[0])}
                />
              </label>
            </div>
            <div className="border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
              >
                Reset ke Data Bawaan Awal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

