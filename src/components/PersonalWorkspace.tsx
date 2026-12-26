import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { DeletedScreen, type DeletionOutcome } from "@/components/account/DeletedScreen";
import { SignInScreen, type Notice, type SignInPhase } from "@/components/account/SignInScreen";
import { untilReset } from "@/lib/usage";
import { account, deleteSignInRecord } from "@/services/account";
import { API_BASE_URL, deleteLibrary, fetchJson } from "@/services/api";
import { SessionContext, type Usage } from "./SessionContext";

/** Forget this tab's tokens, even if the identity service cannot be reached. */
async function clearSession(url: string, publishableKey: string) {
  try {
    await (await account(url, publishableKey)).auth.signOut({ scope: "local" });
  } finally {
    const prefix = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
    for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key);
  }
}

export default function PersonalWorkspace({ url, publishableKey, limits, children }: {
  url: string; publishableKey: string; limits?: Usage["limits"]; children: ReactNode;
}) {
  const [profile, setProfile] = useState({ name: "", email: "" });
  const [usage, setUsage] = useState<Usage>();
  const [phase, setPhase] = useState<SignInPhase>("checking");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [attempt, setAttempt] = useState(0);
  const expiredRef = useRef(false);
  const [deleted, setDeleted] = useState<DeletionOutcome | null>(null);
  const userId = useRef("");

  useEffect(() => {
    let active = true;
    let revision = 0;
    let timer: number;
    let midnight: number;
    expiredRef.current = false;
    const refresh = async () => {
      const current = ++revision;
      const result = await fetchJson<Usage>(API_BASE_URL + "/auth/usage", { cache: "no-store" });
      if (active && current === revision) setUsage(result);
    };
    const expired = () => {
      revision++;
      expiredRef.current = true;
      setUsage(undefined);
      setPhase("signed-out");
      setNotice({ tone: "info", text: "You were signed out because your session ended. Sign in to pick up where you left off." });
    };
    // A failed refresh keeps the last known numbers; the API still enforces every limit.
    const changed = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh().catch(() => undefined), 250);
    };
    const visible = () => { if (document.visibilityState === "visible" && revision > 0 && !expiredRef.current) changed(); };
    const scheduleReset = () => {
      midnight = window.setTimeout(() => { if (revision > 0 && !expiredRef.current) changed(); scheduleReset(); }, untilReset() + 1000);
    };
    // Going back from Google can restore this page mid-redirect.
    const restored = (event: PageTransitionEvent) => { if (event.persisted) setPhase((value) => value === "redirecting" ? "signed-out" : value); };
    window.addEventListener("conceptgraph:session-expired", expired);
    window.addEventListener("conceptgraph:usage", changed);
    window.addEventListener("pageshow", restored);
    document.addEventListener("visibilitychange", visible);
    scheduleReset();
    void (async () => {
      const auth = (await account(url, publishableKey)).auth;
      const { data, error } = await auth.getSession();
      if (!active) return;
      if (error) throw error;
      const params = new URLSearchParams(location.search);
      if (data.session) {
        const { user_metadata: metadata, email } = data.session.user;
        userId.current = data.session.user.id;
        setProfile({ name: String(metadata?.full_name ?? metadata?.name ?? ""), email: email ?? "" });
        try {
          await refresh();
        } catch {
          if (active && !expiredRef.current) setPhase("unreachable");
        }
        return;
      }
      if (params.has("error")) {
        setNotice(params.get("error") === "access_denied"
          ? { tone: "info", text: "Google sign-in was cancelled. Nothing was shared." }
          : { tone: "danger", text: "Google couldn't complete the sign-in. Try again in a moment." });
        for (const key of ["error", "error_code", "error_description"]) params.delete(key);
        const search = params.toString();
        window.history.replaceState(window.history.state, "", location.pathname + (search ? `?${search}` : ""));
      }
      setPhase("signed-out");
    })().catch(() => {
      if (!active) return;
      setPhase("signed-out");
      setNotice({ tone: "danger", text: "We couldn't check your sign-in. Check your connection and try again." });
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearTimeout(midnight);
      window.removeEventListener("conceptgraph:session-expired", expired);
      window.removeEventListener("conceptgraph:usage", changed);
      window.removeEventListener("pageshow", restored);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [url, publishableKey, attempt]);

  async function signIn() {
    setPhase("redirecting");
    setNotice(null);
    try {
      const { error } = await (await account(url, publishableKey)).auth.signInWithOAuth({
        provider: "google", options: { redirectTo: location.origin + "/dashboard", queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
    } catch {
      setPhase("signed-out");
      setNotice({ tone: "danger", text: "Google sign-in didn't open. Check your connection and try again." });
    }
  }

  const signOut = useCallback(async () => {
    setUsage(undefined);
    setPhase("checking");
    try {
      await clearSession(url, publishableKey);
    } finally {
      location.replace("/");
    }
  }, [url, publishableKey]);

  // Another tab of the same account would otherwise keep working until its token expires.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return undefined;
    const channel = new BroadcastChannel("conceptgraph-account");
    channel.onmessage = (event: MessageEvent<{ deleted?: string }>) => {
      if (event.data?.deleted && event.data.deleted === userId.current) void clearSession(url, publishableKey).finally(() => location.replace("/"));
    };
    return () => channel.close();
  }, [url, publishableKey]);

  const deleteAccount = useCallback(async () => {
    // Library first: it needs the session that removing the sign-in record ends.
    const { remaining } = await deleteLibrary();
    const signIn = await deleteSignInRecord(url, publishableKey);
    // The listener above also hears this tab, which should stay to show the result.
    const id = userId.current;
    userId.current = "";
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel("conceptgraph-account");
      channel.postMessage({ deleted: id });
      channel.close();
    }
    await clearSession(url, publishableKey).catch(() => undefined);
    setDeleted({ remaining, signIn });
    setUsage(undefined);
  }, [url, publishableKey]);

  const session = useMemo(() => ({ protectionEnabled: true, ...profile, usage, endSession: () => void signOut(), deleteAccount }), [profile, usage, signOut, deleteAccount]);

  if (deleted) return <DeletedScreen outcome={deleted} />;
  if (usage) return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
  return (
    <SignInScreen
      phase={phase}
      notice={notice}
      limits={limits}
      onSignIn={() => void signIn()}
      onRetry={() => { setPhase("checking"); setNotice(null); setAttempt((value) => value + 1); }}
      onSignOut={() => void signOut()}
    />
  );
}
