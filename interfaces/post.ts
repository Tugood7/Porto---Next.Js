export type Language = "id" | "en";

export interface LocalizedText {
  id: string;
  en: string;
}

export interface LocalizedList {
  id: string[];
  en: string[];
}

export type ProjectCategory = "IoT" | "Web" | "AI" | "Networking";

export interface Project {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  category: ProjectCategory;
  year: string;
  badge?: LocalizedText;
  techStack: string[];
  highlights: LocalizedList;
  image?: string;
  imageFit?: "cover" | "contain";
  githubUrl?: string;
  liveUrl?: string;
  liveLabel?: LocalizedText;
  featured?: boolean;
}

export interface ExperienceItem {
  id: string;
  role: LocalizedText;
  organization: string;
  type: LocalizedText;
  period: LocalizedText;
  points: LocalizedList;
  current?: boolean;
}

export interface AchievementItem {
  id: string;
  title: LocalizedText;
  issuer: string;
  year: string;
  category: LocalizedText;
  description: LocalizedText;
}

export interface SkillGroup {
  id: string;
  title: LocalizedText;
  skills: string[];
}

export interface StatItem {
  id: string;
  value: string;
  label: LocalizedText;
  badge: LocalizedText;
  title: LocalizedText;
  issuer: string;
  period: string;
  description: LocalizedText;
  highlights: LocalizedList;
  accent: "emerald" | "amber" | "violet" | "sky";
  certificateImage?: string;
  certificateImages?: { src: string; label: LocalizedText }[];
  certificateUrl?: string;
  certificateNote?: LocalizedText;
  actionHref?: string;
  actionLabel?: LocalizedText;
}

export interface PostMedia {
  type: "image" | "video";
  url: string;
  caption?: LocalizedText;
}

export interface PostSection {
  heading?: LocalizedText;
  paragraphs: LocalizedList;
  media?: PostMedia;
  code?: {
    language: string;
    snippet: string;
  };
}

export interface Post {
  slug: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  category: "IoT" | "Web" | "AI" | "Networking" | "Education";
  date: string;
  readTimeMinutes: number;
  tags: string[];
  coverMedia?: PostMedia;
  gallery?: PostMedia[];
  sections: PostSection[];
}

export interface LanguageSpoken {
  name: LocalizedText;
  level: LocalizedText;
}

export interface ProfileData {
  name: string;
  shortName: string;
  headline: LocalizedText;
  availability: LocalizedText;
  location: string;
  phone: string;
  whatsappUrl: string;
  githubUsername: string;
  githubUrl: string;
  linkedinName: string;
  linkedinUrl: string;
  instagramHandle: string;
  instagramUrl: string;
  facebookHandle: string;
  facebookUrl: string;
  threadsHandle: string;
  threadsUrl: string;
  email: string;
  profileImage?: string;
  summary: LocalizedText;
  aboutExtended: LocalizedText;
  stats: StatItem[];
}

export interface EducationData {
  institution: string;
  degree: LocalizedText;
  gpa: string;
  period: LocalizedText;
  finalProject: LocalizedText;
  mediaNote: LocalizedText;
}

export interface PortfolioData {
  profile: ProfileData;
  education: EducationData;
  achievements: AchievementItem[];
  skillGroups: SkillGroup[];
  softSkills: LocalizedList;
  languagesSpoken: LanguageSpoken[];
  experiences: ExperienceItem[];
  organizations: ExperienceItem[];
  projects: Project[];
  posts: Post[];
}
