export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const demoMode = !supabaseUrl && !publishableKey && !process.env.SUPABASE_SECRET_KEY;

export const githubOwner = process.env.GITHUB_OWNER?.trim() || "qinglingM";

export function githubReady() {
  return Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY && process.env.GITHUB_WEBHOOK_SECRET);
}
