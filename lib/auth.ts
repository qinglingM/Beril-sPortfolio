import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { publishableKey, supabaseUrl } from "./config";

export async function auth() {
  if (!supabaseUrl || !publishableKey) throw new Error("Supabase Auth is not configured.");
  const jar = await cookies();
  return createServerClient(supabaseUrl, publishableKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try { values.forEach(({ name, value, options }) => jar.set(name, value, options)); }
        catch { /* The proxy refreshes cookies for server-rendered dashboard requests. */ }
      },
    },
  });
}

export async function getOwner() {
  const id = process.env.PORTFOLIO_ADMIN_USER_ID;
  if (!id || !supabaseUrl || !publishableKey) return null;
  const { data: { user } } = await (await auth()).auth.getUser();
  return user?.id === id ? user : null;
}
