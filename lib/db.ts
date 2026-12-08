import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./config";
import { webUrl, type Category, type Project, type ProjectSettings, type Status } from "./projects";

export type ProjectRow = ProjectSettings & {
  github_id: number; repo_name: string; description: string | null; github_url: string; homepage: string | null;
  deployment_url: string | null; topics: string[]; languages: Record<string, number>; readme: string | null;
  created_on_github: string; updated_on_github: string; default_branch: string;
  auto_category: Category; auto_status: Status; can_publish: boolean; published: boolean;
};

const cardFields = "github_id,repo_name,description,github_url,homepage,deployment_url,topics,languages,created_on_github,updated_on_github,auto_category,auto_status,can_publish,published,title,summary,demo_url,cover_url,category_override,status_override,visibility_override";

export function db() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !key) throw new Error("The project database is not configured.");
  return createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function mapProject(row: Omit<ProjectRow, "readme" | "default_branch">, manage: boolean): Project {
  const settings = {
    title: row.title, summary: row.summary, demo_url: row.demo_url, cover_url: row.cover_url,
    category_override: row.category_override, status_override: row.status_override, visibility_override: row.visibility_override,
  };
  const demo = webUrl(row.demo_url ?? row.deployment_url ?? row.homepage);
  return {
    id: row.github_id, name: row.title ?? row.repo_name, description: row.summary ?? row.description ?? "",
    repository: webUrl(row.github_url), demo, cover: webUrl(row.cover_url), category: row.category_override ?? row.auto_category,
    status: row.status_override ?? (row.auto_status === "Building" && demo ? "Live" : row.auto_status),
    languages: Object.entries(row.languages).sort((a, b) => b[1] - a[1]).map(([language]) => language),
    topics: row.topics, updatedAt: row.updated_on_github, createdAt: row.created_on_github, published: row.published,
    ...(manage && { canPublish: row.can_publish, settings, sourceStatus: row.auto_status, sourceCategory: row.auto_category }),
  };
}

export async function listProjects(manage = false) {
  const client = db();
  const projects: Project[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    let query = client.from("projects").select(cardFields).eq("available", true);
    if (!manage) query = query.eq("published", true);
    const { data, error } = await query.order("updated_on_github", { ascending: false }).order("github_id").range(offset, offset + pageSize - 1);
    if (error) throw error;
    projects.push(...data.map((row) => mapProject(row as ProjectRow, manage)));
    if (data.length < pageSize) return projects;
  }
}

export async function getProject(id: number, manage = false) {
  let query = db().from("projects").select(`${cardFields},readme,default_branch`).eq("github_id", id).eq("available", true);
  if (!manage) query = query.eq("published", true);
  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as unknown as ProjectRow;
  return { project: mapProject(row, manage), readme: row.readme, defaultBranch: row.default_branch };
}

export async function githubConnected() {
  const { data, error } = await db().from("sync_logs").select("message")
    .eq("outcome", "success").order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return Boolean(data && data.message !== "GitHub App installation is inactive.");
}

export async function latestSync() {
  const { data, error } = await db().from("sync_logs")
    .select("source,started_at,finished_at,outcome,added,updated,removed,message")
    .order("started_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}
