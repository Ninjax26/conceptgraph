import { useEffect, useState, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { account } from "@/services/account";
import { API_BASE_URL, fetchJson } from "@/services/api";
import { SessionContext, type Usage } from "./SessionContext";
import { Spinner } from "./ui/primitives";

export default function PersonalWorkspace({ url, publishableKey, children }: {
  url: string; publishableKey: string; children: ReactNode;
}) {
  const [email, setEmail] = useState("");
  const [usage, setUsage] = useState<Usage>();
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    let revision = 0;
    let timer: number;
    const refresh = async () => {
      const current = ++revision;
      const result = await fetchJson<Usage>(API_BASE_URL + "/auth/usage", { cache: "no-store" });
      if (active && current === revision) setUsage(result);
    };
    const expired = () => {
      revision++;
      setUsage(undefined);
      setMessage("Your session could not be verified. Please sign in again.");
      setLoading(false);
    };
    const changed = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void refresh().catch(() => setMessage("Usage unavailable.")), 250);
    };
    window.addEventListener("conceptgraph:session-expired", expired);
    window.addEventListener("conceptgraph:usage", changed);
    void (async () => {
      const auth = (await account(url, publishableKey)).auth;
      const { data, error } = await auth.getSession();
      if (!active) return;
      if (error) throw error;
      if (data.session) {
        setEmail(data.session.user.email ?? "Personal workspace");
        await refresh();
      } else if (new URLSearchParams(location.search).has("error")) {
        setMessage("Sign-in was cancelled. You can try again.");
      }
      if (active) setLoading(false);
    })().catch(() => {
      if (active) {
        setLoading(false);
        setMessage("We couldn't verify your account. Try again or continue with the public sample.");
      }
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("conceptgraph:session-expired", expired);
      window.removeEventListener("conceptgraph:usage", changed);
    };
  }, [url, publishableKey, retry]);

  async function signIn() {
    setLoading(true);
    try {
      const { error } = await (await account(url, publishableKey)).auth.signInWithOAuth({
        provider: "google", options: { redirectTo: location.origin + "/dashboard", queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
    } catch {
      setMessage("Google sign-in is unavailable. Please try again.");
      setLoading(false);
    }
  }

  async function signOut() {
    setUsage(undefined);
    setLoading(true);
    try {
      await (await account(url, publishableKey)).auth.signOut({ scope: "local" });
    } finally {
      const prefix = "sb-" + new URL(url).hostname.split(".")[0] + "-auth-token";
      for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix)) sessionStorage.removeItem(key);
      location.replace("/");
    }
  }

  if (loading) return <main className="grid min-h-[60vh] place-items-center"><Spinner label="Checking account…" /></main>;
  if (usage) return (
    <SessionContext.Provider value={{ protectionEnabled: true, email, usage, endSession: () => void signOut() }}>
      {children}
    </SessionContext.Provider>
  );
  return (
    <main className="grid min-h-[80dvh] place-items-center px-4 py-12">
      <section className="rise-in w-full max-w-md rounded-xl border border-line bg-surface p-7 shadow-overlay sm:p-9">
        <p className="eyebrow flex items-center gap-2"><ShieldCheck size={16} /> Personal workspace</p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Your private library</h1>
        <p className="mt-3 text-sm leading-6 text-ink-secondary">Keep your course PDFs together, explore their connections and ask questions with page citations.</p>
        <button className="btn-primary btn-lg mt-7 w-full" onClick={() => void signIn()}>Continue with Google</button>
        {message && <p role="alert" className="mt-3 text-sm text-danger">{message} <button className="underline" onClick={() => { setLoading(true); setMessage(""); setRetry(retry + 1); }}>Retry</button></p>}
        <a href="/sample" data-route className="btn-secondary btn-lg mt-3 w-full">Explore the public sample</a>
        <p className="mt-6 border-t border-line pt-4 text-xs leading-5 text-ink-muted">Other users cannot access your library. External AI services process document content and questions. Only upload material you can share with those services. <a className="underline" href="/privacy.html">Privacy policy</a></p>
      </section>
    </main>
  );
}
