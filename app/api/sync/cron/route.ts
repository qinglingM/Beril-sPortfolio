import { githubReady } from "@/lib/config";
import { secretMatches } from "@/lib/github";
import { syncGitHub } from "@/lib/sync";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !githubReady()) return Response.json({ error: "Sync is not configured." }, { status: 503 });
  if (!secretMatches(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response(null, { status: 401 });
  }

  try {
    return Response.json(await syncGitHub("cron"), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Scheduled GitHub sync failed", error);
    return Response.json({ error: "GitHub sync failed. See the dashboard sync log." }, { status: 500 });
  }
}
