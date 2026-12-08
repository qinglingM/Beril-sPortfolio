export const categories = ["AI / SaaS", "Tools", "Games", "Other"] as const;
export const statuses = ["Live", "Building", "Archived"] as const;
export type Category = (typeof categories)[number];
export type Status = (typeof statuses)[number];

export interface Project {
  id: number;
  name: string;
  description: string;
  repository: string | null;
  demo: string | null;
  cover: string | null;
  artwork?: number;
  category: Category;
  status: Status;
  languages: string[];
  topics: string[];
  updatedAt: string | null;
  createdAt: string | null;
  published: boolean;
  canPublish?: boolean;
  sourceStatus?: Status;
  sourceCategory?: Category;
  settings?: ProjectSettings;
  previewDefaults?: Pick<Project, "name" | "description" | "demo" | "cover">;
}

export interface ProjectSettings {
  title: string | null;
  summary: string | null;
  demo_url: string | null;
  cover_url: string | null;
  category_override: Category | null;
  status_override: Status | null;
  visibility_override: boolean | null;
}

export interface ProjectDetail {
  project: Project;
  readme: string | null;
  defaultBranch: string | null;
}

export function webUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value.trim());
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password
      ? url.href : null;
  } catch {
    return null;
  }
}

export function projectDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value));
}
