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

export type SignInRecord = "deleted" | "too-new" | "kept";

/** Needs supabase/delete_own_account.sql installed in the sign-in project. */
export async function deleteSignInRecord(url: string, key: string): Promise<SignInRecord> {
  try {
    const { data, error } = await (await account(url, key)).rpc("delete_own_account");
    if (error) return "kept";
    return data === true ? "deleted" : "too-new";
  } catch {
    return "kept";
  }
}

export async function accessToken() {
  if (!client) return null;
  const { data, error } = await (await client).auth.getSession();
  if (error || !data.session) {
    // The session ended in this tab. Return to sign-in instead of failing request by request.
    if (!error) window.dispatchEvent(new CustomEvent("conceptgraph:session-expired"));
    throw new Error("Please sign in again.");
  }
  return data.session.access_token;
}
