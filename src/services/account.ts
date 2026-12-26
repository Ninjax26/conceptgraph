import type { SupabaseClient } from "@supabase/supabase-js";

let client: Promise<SupabaseClient> | undefined;

// Only load the identity SDK for a configured personal workspace. Tab-scoped
// sessions keep one account's pending uploads out of another tab's session.
export function account(url: string, key: string) {
  return client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(url, key, { auth: {
      flowType: "pkce", storage: window.sessionStorage, detectSessionInUrl: true,
    } })
  );
}

export async function accessToken() {
  if (!client) return null;
  const { data, error } = await (await client).auth.getSession();
  if (error || !data.session) throw new Error("Please sign in again.");
  return data.session.access_token;
}
