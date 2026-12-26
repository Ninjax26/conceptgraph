import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, CloudOff, KeyRound, LoaderCircle, RotateCw, ShieldCheck } from "lucide-react";

import PersonalWorkspace from "./PersonalWorkspace";
import { SessionContext, type Usage } from "@/components/SessionContext";
import { Spinner } from "@/components/ui/primitives";
import { cleanError } from "@/lib/uploadLabels";
import { createAuthSession, deleteAuthSession, getAuthSession } from "@/services/api";

type AccessState = "checking" | "locked" | "unlocked" | "error";

export default function DemoAccessGate({ children }: { children: ReactNode }): JSX.Element {
  const [personal, setPersonal] = useState<{url: string; publishableKey: string; limits?: Usage["limits"]}>();
  const [state, setState] = useState<AccessState>("checking");
  const [accessCode, setAccessCode] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [protectionEnabled, setProtectionEnabled] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const sessionExpired = () => {
      setState("locked");
      setMessage("Your session has expired. Enter the access code to continue.");
      setAccessCode("");
    };
    window.addEventListener("conceptgraph:session-expired", sessionExpired);
    return () => window.removeEventListener("conceptgraph:session-expired", sessionExpired);
  }, []);

  useEffect(() => {
    let active = true;
    setState("checking");
    getAuthSession()
      .then((session) => {
        if (!active) return;
        if (session.supabase_url && session.publishable_key) {
          setPersonal({url: session.supabase_url, publishableKey: session.publishable_key, limits: session.limits});
          return;
        }
        setProtectionEnabled(session.enabled);
        setState(session.authenticated ? "unlocked" : "locked");
      })
      .catch(() => {
        if (!active) return;
        setState("error");
        setMessage("The server sleeps when nobody is using it and takes about 30 seconds to wake. The sample works without it.");
      });
    return () => { active = false; };
  }, [attempt]);

  async function unlock(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setSubmitting(true);
    setMessage("");
    try {
      const issuedSession = await createAuthSession(accessCode);
      if (issuedSession.authenticated) {
        const verifiedSession = await getAuthSession();
        if (!verifiedSession.authenticated) throw new Error("The temporary session could not be verified. Please try again.");
        setProtectionEnabled(verifiedSession.enabled);
        setAccessCode("");
        setState("unlocked");
      }
    } catch (error) {
      setMessage(error instanceof Error ? cleanError(error.message) : "Dashboard access failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const session = useMemo(() => ({
    protectionEnabled,
    endSession: () => {
      void deleteAuthSession().catch(() => undefined).finally(() => setState("locked"));
    },
  }), [protectionEnabled]);

  if (personal) return <PersonalWorkspace {...personal}>{children}</PersonalWorkspace>;
  if (state === "checking") return <Connecting />;

  if (state === "error") {
    return (
      <main className="grid min-h-[calc(100dvh-56px)] place-items-center px-5 py-12">
        <div role="alert" className="rise-in w-full max-w-md text-center">
          <CloudOff className="mx-auto h-8 w-8 text-warning" aria-hidden="true" />
          <h1 className="mt-5 font-serif text-[32px] font-medium leading-tight tracking-[-0.02em]">The workspace isn't answering</h1>
          <p className="mt-3 text-[15px] leading-7 text-ink-secondary">{message}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="btn-primary btn-lg"><RotateCw className="h-4 w-4" aria-hidden="true" /> Try again</button>
            <a href="/sample" data-route className="btn-secondary btn-lg">Open the sample</a>
          </div>
        </div>
      </main>
    );
  }

  if (state === "unlocked") {
    return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
  }

  return (
    <main className="grid min-h-[calc(100dvh-56px)] place-items-center px-4 py-10">
      <div className="rise-in grid w-full max-w-4xl overflow-hidden rounded-xl border border-line bg-surface shadow-overlay md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="p-6 sm:p-9">
          <p className="eyebrow flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Reviewer workspace</p>
          <h1 className="mt-4 text-[28px] font-semibold leading-tight tracking-[-0.02em]">Sign in with your access code</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-ink-secondary">
            Upload course PDFs, follow their processing, and ask live questions with cited sources.
          </p>

            <form onSubmit={(event) => void unlock(event)} className="mt-7 space-y-3">
              <label className="label block" htmlFor="demo-access-code">Access code</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                <input
                  id="demo-access-code"
                  type="password"
                  autoComplete="current-password"
                  value={accessCode}
                  onChange={(event) => setAccessCode(event.target.value)}
                  aria-invalid={message ? true : undefined}
                  aria-describedby={message ? "demo-access-error" : "demo-access-help"}
                  className="field h-11 pl-10"
                  placeholder="Enter the code you were given"
                  required
                  disabled={submitting}
                  autoFocus
                />
              </div>
              {message ? (
                <p id="demo-access-error" role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm leading-5 text-danger">{message}</p>
              ) : (
                <p id="demo-access-help" className="text-meta text-ink-muted">Codes are shared with portfolio reviewers. Sessions last up to 12 hours.</p>
              )}
              <button type="submit" disabled={submitting || !accessCode.trim()} className="btn-primary btn-lg w-full">
                {submitting ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
                {submitting ? "Verifying…" : "Continue"}
              </button>
            </form>
          <p className="mt-6 border-t border-line pt-4 text-meta leading-5 text-ink-muted">
            The workspace is shared: other reviewers can see your uploads, and uploads are removed automatically after a few days. Use non-confidential material.
          </p>
        </section>

        <aside className="flex flex-col justify-between gap-6 border-t border-line bg-surface-muted/50 p-6 sm:p-9 md:border-l md:border-t-0">
          <div>
            <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="mt-4 font-serif text-[24px] font-medium leading-tight tracking-[-0.01em]">No code? Start with the prepared sample.</h2>
            <p className="mt-2 text-sm leading-6 text-ink-secondary">Saved answers, citations and concept paths over three fixture PDFs. No sign-in, no AI calls.</p>
          </div>
          <a href="/sample" data-route className="btn-secondary w-fit">
            Explore sample <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>
        </aside>
      </div>
    </main>
  );
}

function Connecting(): JSX.Element {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <main className="grid min-h-[calc(100dvh-56px)] place-items-center p-6 text-center text-ink-secondary">
      <div>
        <Spinner label="Connecting to your workspace…" />
        <p role="status" className="mx-auto mt-3 min-h-[4.5rem] max-w-xs text-sm leading-6 text-ink-muted">
          {slow ? <>The server was asleep and is waking up, which takes about 30 seconds. <a href="/sample" data-route className="text-accent underline underline-offset-2">Open the sample</a> meanwhile.</> : null}
        </p>
      </div>
    </main>
  );
}
