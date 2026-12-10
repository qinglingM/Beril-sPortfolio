import "server-only";
import { createSign, timingSafeEqual } from "node:crypto";
import { githubOwner } from "./config";
import { webUrl, type Category, type Status } from "./projects";

export class GitHubError extends Error {
  constructor(public readonly status: number) {
    super(`GitHub API returned ${status}.`);
  }
}

export interface Repository {
  id: number;
  owner: { login: string };
  name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  created_at: string;
  updated_at: string;
  pushed_at: string | null;
  default_branch: string;
  language: string | null;
  topics?: string[];
  private: boolean;
  visibility?: string;
  archived: boolean;
  disabled: boolean;
  fork: boolean;
}

export function belongsToOwner(login: string | undefined) {
  return login?.toLowerCase() === githubOwner.toLowerCase();
}

export function repositoryUpdatedAt(repo: Pick<Repository, "pushed_at" | "updated_at">) {
  return repo.pushed_at && repo.pushed_at > repo.updated_at ? repo.pushed_at : repo.updated_at;
}

async function github<T>(path: string, token: string, method = "GET"): Promise<T> {
  const response = await fetch(`https://api.github.com${path}`, {
    method, cache: "no-store", signal: AbortSignal.timeout(12_000),
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (!response.ok) throw new GitHubError(response.status);
  return response.json();
}

function appToken() {
  const { GITHUB_APP_ID: id, GITHUB_APP_PRIVATE_KEY: key } = process.env;
  if (!id || !key) throw new Error("GitHub App credentials are missing.");
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({ iat: now - 60, exp: now + 540, iss: id })}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(key.replace(/\\n/g, "\n"), "base64url")}`;
}

export async function installation() {
  const jwt = appToken();
  let app: { id: number; suspended_at: string | null };
  try {
    app = await github(`/users/${encodeURIComponent(githubOwner)}/installation`, jwt);
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null;
    throw error;
  }
  if (app.suspended_at) return null;
  return {
    id: app.id,
    async token() {
      const { token } = await github<{ token: string }>(`/app/installations/${app.id}/access_tokens`, jwt, "POST");
      return token;
    },
  };
}

export async function repositories(token: string) {
  const repositories: Repository[] = [];
  for (let page = 1; ; page++) {
    const result = await github<{ repositories: Repository[]; total_count: number }>(
      `/installation/repositories?per_page=100&page=${page}`, token,
    );
    repositories.push(...result.repositories);
    if (result.repositories.length < 100 || repositories.length >= result.total_count) {
      const unique = [...new Map(repositories.map((repo) => [repo.id, repo])).values()];
      if (unique.length !== result.total_count) throw new Error("The GitHub repository list changed during sync. Retry the full sync.");
      return unique.filter((repo) => belongsToOwner(repo.owner.login));
    }
  }
}

function pathFor(name: string) {
  return `/repos/${encodeURIComponent(githubOwner)}/${encodeURIComponent(name)}`;
}

export async function repository(name: string, id: number, token: string) {
  try {
    const repo = await github<Repository>(pathFor(name), token);
    // A rename can redirect the old name. An unrelated repo can also reuse that name.
    return repo.id === id && belongsToOwner(repo.owner.login) ? repo : null;
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return null;
    throw error;
  }
}

function categorize(repo: Repository): Category {
  const signals = `${repo.name} ${repo.topics?.join(" ") ?? ""} ${repo.language ?? ""}`.toLowerCase();
  if (/(^|[\s_-])(game|games|gaming|gamedev|gamejam|godot|unity|phaser|gdscript|puzzle)(?=$|[\s_-])/.test(signals)) return "Games";
  if (/(^|[\s_-])(ai|saas|llm|gpt|openai|agent|agents|machine-learning)(?=$|[\s_-])/.test(signals)) return "AI / SaaS";
  if (/(^|[\s_-])(app|tool|tools|productivity|utility|cli|automation|extension|dashboard)(?=$|[\s_-])/.test(signals)) return "Tools";
  return "Other";
}

async function optional<T>(read: () => Promise<T>, fallback: T, warn: () => void): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof GitHubError && (error.status === 404 || error.status === 409)) return fallback;
    warn();
    throw error;
  }
}

interface Deployment { id: number; production_environment?: boolean; environment: string }
interface DeploymentStatus { state: string; environment_url?: string | null }

async function productionUrl(path: string, token: string) {
  const deployments = await github<Deployment[]>(`${path}/deployments?per_page=15`, token);
  const production = deployments.filter((item) => item.production_environment || /^production$/i.test(item.environment));
  for (const deployment of production.slice(0, 3)) {
    const [status] = await github<DeploymentStatus[]>(`${path}/deployments/${deployment.id}/statuses?per_page=1`, token);
    const url = webUrl(status?.environment_url);
    if (status?.state === "success" && url) return url;
  }
  return null;
}

export async function snapshot(repo: Repository, token: string, warn: () => void = () => {}) {
  const path = pathFor(repo.name);
  const homepage = webUrl(repo.homepage);
  const topics = repo.topics ?? [];
  const privateRepo = repo.private || (repo.visibility !== undefined && repo.visibility !== "public");
  const publishable = !privateRepo && !repo.disabled;
  const sensitive = topics.some((topic) => /(^|-)(internal|private|company|work|client|confidential)(-|$)/i.test(topic));
  const eligible = publishable && !sensitive && !repo.fork && !repo.archived;
  const autoPublish = eligible && (process.env.PORTFOLIO_AUTO_PUBLISH === "public" || topics.some((topic) => topic === "portfolio" || topic === "showcase"));

  const optionalRead = async <T>(work: () => Promise<T>, missing: T) => {
    try { return await optional(work, missing, warn); }
    catch { return undefined; }
  };
  const [languages, readme, deploymentUrl] = await Promise.all([
    optionalRead(() => github<Record<string, number>>(`${path}/languages`, token), repo.language ? { [repo.language]: 1 } : {}),
    optionalRead(async () => {
      const result = await github<{ content?: string; encoding?: string; size?: number }>(`${path}/readme`, token);
      return result.encoding === "base64" && result.content
        ? Buffer.from(result.content, "base64").toString("utf8").slice(0, 80_000) : null;
    }, null),
    homepage ? null : optionalRead(() => productionUrl(path, token), null),
  ]);

  const autoStatus: Status = repo.archived ? "Archived" : homepage || deploymentUrl ? "Live" : "Building";
  return {
    github_id: repo.id, repo_name: repo.name, description: repo.description, github_url: repo.html_url,
    homepage, deployment_url: deploymentUrl, topics, languages, readme,
    created_on_github: repo.created_at, updated_on_github: repositoryUpdatedAt(repo),
    default_branch: repo.default_branch, auto_category: categorize(repo), auto_status: autoStatus,
    is_private: privateRepo, is_disabled: repo.disabled, auto_publish: autoPublish,
  };
}

export function secretMatches(actual: string, expected: string) {
  const left = Buffer.from(actual);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
