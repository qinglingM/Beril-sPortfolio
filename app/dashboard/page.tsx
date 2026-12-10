import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Shell } from "@/components/shell";
import { Workspace } from "@/components/workspace";
import { getOwner } from "@/lib/auth";
import { demoMode, githubOwner, githubReady, githubWebhookActive, syncLookbackDays } from "@/lib/config";
import { githubConnected, latestSync, listProjects } from "@/lib/db";
import { exampleProjects } from "@/lib/examples";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export default async function Dashboard() {
  if (demoMode) return <Shell manage><Workspace manage projects={exampleProjects} connection="demo" owner={githubOwner} /></Shell>;
  if (!await getOwner()) redirect("/login");
  const slug = process.env.GITHUB_APP_SLUG;
  const installUrl = slug ? `https://github.com/apps/${encodeURIComponent(slug)}/installations/new` : undefined;
  try {
    const [projects, log, installed] = await Promise.all([listProjects(true), latestSync(), githubReady() ? githubConnected() : false]);
    const connection = githubReady() ? installed ? "connected" : "ready" : "offline";
    return <Shell manage signedIn><Workspace manage projects={projects} log={log} connection={connection} owner={githubOwner}
      installUrl={installUrl} autoSync={githubWebhookActive} lookbackDays={syncLookbackDays()} /></Shell>;
  } catch (error) {
    console.error("Dashboard data failed to load", error);
    return <Shell manage signedIn><Workspace manage projects={[]} connection="offline" owner={githubOwner} problem="Check the Supabase connection and database migration." /></Shell>;
  }
}
