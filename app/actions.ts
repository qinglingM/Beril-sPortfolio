"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth, getOwner } from "@/lib/auth";
import { githubReady } from "@/lib/config";
import { db } from "@/lib/db";
import { categories, statuses, webUrl, type Category, type Status } from "@/lib/projects";
import { syncGitHub } from "@/lib/sync";

export type ActionState = { message?: string; ok?: boolean };

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  if (!process.env.PORTFOLIO_ADMIN_USER_ID) return { message: "Owner sign-in has not been configured." };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { message: "Enter your email and password." };
  try {
    const client = await auth();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user || data.user.id !== process.env.PORTFOLIO_ADMIN_USER_ID) {
      if (data.user) await client.auth.signOut({ scope: "local" });
      return { message: "Sign-in failed. Check your owner credentials." };
    }
  } catch (error) {
    console.error("Owner sign-in failed", error);
    return { message: "Sign-in is temporarily unavailable." };
  }
  redirect("/dashboard");
}

export async function signOut() {
  await (await auth()).auth.signOut({ scope: "local" });
  redirect("/");
}

export async function updateProject(_: ActionState, form: FormData): Promise<ActionState> {
  if (!await getOwner()) return { message: "Sign in to edit projects." };
  const get = (key: string) => String(form.get(key) ?? "").trim() || null;
  const id = Number(get("id"));
  const title = get("title");
  const summary = get("summary");
  const demo = get("demo_url");
  const cover = get("cover_url");
  const category = get("category");
  const status = get("status");
  const visibility = get("visibility");

  if (!Number.isSafeInteger(id) || id < 1 || (title && title.length > 120) || (summary && summary.length > 500)) {
    return { message: "Check the project name and description lengths." };
  }
  if ((category && !categories.includes(category as Category)) || (status && !statuses.includes(status as Status)) ||
    (visibility && visibility !== "public" && visibility !== "hidden")) return { message: "Choose valid project settings." };
  if ((demo && (!webUrl(demo) || demo.length > 2048)) || (cover && (!webUrl(cover) || cover.length > 2048))) {
    return { message: "Enter full HTTP or HTTPS links for the demo and cover." };
  }

  const client = db();
  let query = client.from("projects").update({
    title, summary, demo_url: webUrl(demo), cover_url: webUrl(cover), category_override: category, status_override: status,
    visibility_override: visibility === "public" ? true : visibility === "hidden" ? false : null,
  }).eq("github_id", id).eq("available", true);
  if (visibility === "public") query = query.eq("can_publish", true);
  const { data, error } = await query.select("github_id").maybeSingle();
  if (error) {
    console.error("Project update failed", error);
    return { message: "Could not save this project. Try again." };
  }
  if (!data) return { message: "This repository is private or is no longer available." };
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${id}`);
  return { ok: true, message: "Project saved." };
}

export async function syncNow(_: ActionState, _form: FormData): Promise<ActionState> {
  if (!await getOwner()) return { message: "Sign in to sync GitHub." };
  if (!githubReady()) return { message: "Configure the GitHub App before syncing." };
  try {
    const result = await syncGitHub("manual");
    revalidatePath("/");
    revalidatePath("/dashboard");
    if (!result) return { message: "GitHub installation could not be verified." };
    return {
      ok: true,
      message: `Sync complete · ${result.added} added · ${result.updated} refreshed · ${result.removed} removed.${result.message ? ` ${result.message}` : ""}`,
    };
  } catch (error) {
    console.error("Manual GitHub sync failed", error);
    return { message: "Sync failed. Refresh the dashboard to see the latest sync log." };
  }
}
