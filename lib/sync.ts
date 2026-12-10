import "server-only";
import { syncWindows } from "./config";
import { db } from "./db";
import { installation, repositories, repository, repositoryUpdatedAt, snapshot } from "./github";

type SyncSource = "manual" | "cron" | "webhook";
type Target = { id: number; name: string };
type Snapshot = Awaited<ReturnType<typeof snapshot>>;
export type SyncResult = { added: number; updated: number; removed: number; message: string | null };

export async function syncGitHub(source: SyncSource, target?: Target, expectedInstallation?: number, delivery?: string) {
  const started = new Date().toISOString();
  const client = db();
  try {
    const { updatedDays, createdDays } = syncWindows();
    const startedAt = Date.parse(started);
    const updatedCutoff = updatedDays === null ? null : startedAt - updatedDays * 86_400_000;
    const createdCutoff = createdDays === null ? null : startedAt - createdDays * 86_400_000;
    const app = await installation();
    if (app && expectedInstallation && app.id !== expectedInstallation) return null;
    if (!app && source === "manual") throw new Error("Install the GitHub App on your account first.");

    const token = app ? await app.token() : null;
    const single = target && token ? await repository(target.name, target.id, token) : null;
    const candidates = !token ? [] : target ? (single ? [single] : []) : await repositories(token);
    const repos = candidates.filter((repo) =>
      (updatedCutoff === null && createdCutoff === null) ||
      (updatedCutoff !== null && Date.parse(repositoryUpdatedAt(repo)) >= updatedCutoff) ||
      (createdCutoff !== null && Date.parse(repo.created_at) >= createdCutoff));
    const snapshots: Snapshot[] = [];
    let warnings = 0;

    // Bound the request burst when importing a large account.
    if (token) {
      for (let offset = 0; offset < repos.length; offset += 8) {
        snapshots.push(...await Promise.all(repos.slice(offset, offset + 8).map((repo) =>
          snapshot(repo, token, () => { warnings++; }))));
      }
    }

    const message = !app ? "GitHub App installation is inactive." :
      warnings ? `${warnings} metadata requests failed. The next sync will retry.` : null;
    const { data, error } = await client.rpc("apply_github_sync", {
      snapshots, seen_at: started, sync_source: source, target_id: token ? target?.id ?? null : null,
      delivery_id: delivery ?? null, sync_message: message,
    });
    if (error) throw error;
    return data as SyncResult;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sync GitHub projects.";
    const log = await client.from("sync_logs").insert({
      source, started_at: started, finished_at: new Date().toISOString(), outcome: "error", message, delivery: delivery ?? null,
    });
    if (log.error) console.error("Unable to record GitHub sync failure", log.error);
    throw error;
  }
}
