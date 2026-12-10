export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const demoMode = !supabaseUrl && !publishableKey && !process.env.SUPABASE_SECRET_KEY;

export const githubOwner = process.env.GITHUB_OWNER?.trim() || "qinglingM";
export const githubWebhookActive = process.env.GITHUB_WEBHOOK_ACTIVE !== "false";

export function syncLookbackDays() {
  const value = process.env.GITHUB_SYNC_LOOKBACK_DAYS?.trim();
  if (!value) return null;
  const days = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(days) || days < 1 || days > 36500) {
    throw new Error("GITHUB_SYNC_LOOKBACK_DAYS must be a positive whole number of days.");
  }
  return days;
}

export function githubReady() {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY && process.env.GITHUB_WEBHOOK_SECRET);
}
