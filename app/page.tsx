import { Shell } from "@/components/shell";
import { Workspace } from "@/components/workspace";
import { demoMode, githubOwner, githubReady, githubWebhookActive } from "@/lib/config";
import { githubConnected, listProjects } from "@/lib/db";
import { exampleProjects } from "@/lib/examples";

export const dynamic = "force-dynamic";

export default async function Home() {
  if (demoMode) return <Shell><Workspace projects={exampleProjects} connection="demo" owner={githubOwner} /></Shell>;
  try {
    const [projects, connected] = await Promise.all([listProjects(), githubReady() ? githubConnected() : false]);
    return <Shell><Workspace projects={projects} connection={connected ? "connected" : githubReady() ? "ready" : "offline"} owner={githubOwner} autoSync={githubWebhookActive} /></Shell>;
  } catch (error) {
    console.error("Portfolio data failed to load", error);
    return <Shell><Workspace projects={[]} connection="offline" owner={githubOwner} problem="Please try again in a moment." /></Shell>;
  }
}
