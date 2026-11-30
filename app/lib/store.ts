import fs from "fs/promises";
import path from "path";
import {
  achievements,
  education,
  experiences,
  languagesSpoken,
  organizations,
  posts,
  profile,
  projects,
  skillGroups,
  softSkills,
} from "@/data/portfolio";
import { PortfolioData } from "@/interfaces/post";

export const STORAGE_DIR = path.join(process.cwd(), "storage");
export const UPLOADS_DIR = path.join(STORAGE_DIR, "uploads");
export const DATA_FILE = path.join(STORAGE_DIR, "portfolio-data.json");

export function getDefaultPortfolioData(): PortfolioData {
  return structuredClone({
    profile: {
      ...profile,
      profileImage: "/profile-cutout.png",
    },
    education,
    achievements,
    skillGroups,
    softSkills,
    languagesSpoken,
    experiences,
    organizations,
    projects,
    posts,
  });
}

async function ensureStorageDirs() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

export async function getPortfolioData(): Promise<PortfolioData> {
  const defaults = getDefaultPortfolioData();
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Partial<PortfolioData>;
    return {
      profile: {
        ...defaults.profile,
        ...(parsed.profile ?? {}),
        stats: parsed.profile?.stats ?? defaults.profile.stats,
      },
      education: {
        ...defaults.education,
        ...(parsed.education ?? {}),
      },
      achievements: parsed.achievements ?? defaults.achievements,
      skillGroups: parsed.skillGroups ?? defaults.skillGroups,
      softSkills: parsed.softSkills ?? defaults.softSkills,
      languagesSpoken: parsed.languagesSpoken ?? defaults.languagesSpoken,
      experiences: parsed.experiences ?? defaults.experiences,
      organizations: parsed.organizations ?? defaults.organizations,
      projects: parsed.projects ?? defaults.projects,
      posts: parsed.posts ?? defaults.posts,
    };
  } catch {
    return defaults;
  }
}

export async function savePortfolioData(data: PortfolioData): Promise<void> {
  await ensureStorageDirs();
  const tempFile = `${DATA_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(data, null, 2), "utf-8");
  await fs.rename(tempFile, DATA_FILE);
}

export async function resetPortfolioData(): Promise<PortfolioData> {
  const defaults = getDefaultPortfolioData();
  await savePortfolioData(defaults);
  return defaults;
}

