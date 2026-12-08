import { createHmac } from "node:crypto";
import { after } from "next/server";
import { belongsToOwner, secretMatches } from "@/lib/github";
import { syncGitHub } from "@/lib/sync";

export const runtime = "nodejs";
export const maxDuration = 300;

interface EventPayload {
  installation?: { id?: number; account?: { login?: string } };
  repository?: { id?: number; name?: string; owner?: { login?: string } };
  ref?: string;
}

export async function POST(request: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  const signature = request.headers.get("x-hub-signature-256");
  if (!signature) return new Response(null, { status: 401 });
  const body = Buffer.from(await request.arrayBuffer());
  const digest = `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
  if (!secretMatches(signature, digest)) return new Response(null, { status: 401 });

  const event = request.headers.get("x-github-event");
  if (event === "ping") return Response.json({ received: true });
  let payload: EventPayload;
  try { payload = JSON.parse(body.toString("utf8")); }
  catch { return new Response(null, { status: 400 }); }

  const installationId = payload?.installation?.id;
  if (!installationId) return new Response(null, { status: 204 });
  const delivery = request.headers.get("x-github-delivery") ?? undefined;
  const repo = payload.repository;
  const run = (target?: { id: number; name: string }) => {
    after(async () => {
      try { await syncGitHub("webhook", target, installationId, delivery); }
      catch (error) { console.error("GitHub webhook sync failed", error); }
    });
    return Response.json({ queued: true }, { status: 202 });
  };

  if (event === "installation" || event === "installation_repositories") {
    return belongsToOwner(payload.installation?.account?.login) ? run() : new Response(null, { status: 204 });
  }

  if ((event === "repository" || event === "push" || event === "deployment_status") && repo?.id && repo.name) {
    if (belongsToOwner(repo.owner?.login)) return run({ id: repo.id, name: repo.name });
    // Repository transfer events can name the new owner. Reconcile the installation.
    if (event === "repository") return run();
  }
  return new Response(null, { status: 204 });
}
