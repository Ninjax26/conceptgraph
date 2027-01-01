import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Loader2, LogOut, Trash2 } from "lucide-react";

import { useReviewerSession } from "@/components/SessionContext";
import { Dialog } from "@/components/ui/primitives";
import { cleanError } from "@/lib/uploadLabels";
import { megabytes, plural, resetTime } from "@/lib/usage";
import { Avatar, UsageMeter } from "./UsageMeter";

export function AccountView({ onLibrary }: { onLibrary: () => void }): JSX.Element | null {
  const { usage, name, email, endSession, deleteAccount } = useReviewerSession();
  if (!usage) return null;
  const { used, limits } = usage;
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-10">
      <header className="flex flex-wrap items-center gap-4">
        <Avatar name={name || email || "?"} className="h-14 w-14 text-[19px]" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-[-0.02em]">{name || "Your account"}</h1>
          <p className="truncate text-sm text-ink-secondary">{email}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={endSession}><LogOut className="h-4 w-4" aria-hidden="true" /> Sign out</button>
      </header>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <section className="panel p-5" aria-labelledby="today-heading">
          <h2 id="today-heading" className="text-[16px] font-semibold">Today</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">Resets at {resetTime()} your time.</p>
          <div className="mt-5 space-y-5">
            <UsageMeter label="Questions" used={used.questions} limit={limits.questions} note="Each retrieval mode you compare counts as one. The first few refusals each day are free." />
            <UsageMeter label="Uploads" used={used.uploads} limit={limits.uploads} note="New PDFs only. Sending a PDF that is already in the course is free." />
            {limits.retries ? <UsageMeter label="Retries" used={used.retries ?? 0} limit={limits.retries} note="Continue graph, Read again and published page corrections." /> : null}
          </div>
        </section>
        <section className="panel p-5" aria-labelledby="library-heading">
          <h2 id="library-heading" className="text-[16px] font-semibold">Library space</h2>
          <p className="mt-0.5 text-[13px] text-ink-muted">Deleting a PDF frees its space straight away.</p>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <UsageMeter label="PDFs" used={used.documents} limit={limits.documents} />
            <UsageMeter label="Courses" used={used.courses} limit={limits.courses} />
            <UsageMeter label="Pages" used={used.pages} limit={limits.pages} />
            <UsageMeter label="Storage" used={used.source_bytes} limit={limits.source_bytes} value={`${megabytes(used.source_bytes)} of ${megabytes(limits.source_bytes)} MB`} />
          </div>
          <button type="button" className="btn-ghost btn-sm -ml-2.5 mt-4 text-accent hover:text-accent" onClick={onLibrary}>Manage PDFs in the library</button>
        </section>
      </div>

      <section className="mt-8" aria-labelledby="privacy-heading">
        <h2 id="privacy-heading" className="text-[16px] font-semibold">Your data</h2>
        <dl className="mt-3 divide-y divide-line border-y border-line text-sm leading-6">
          {[
            ["Who can see it", "Other people using ConceptGraph can't open your PDFs, answers or concept maps. The developer runs the servers they are stored on."],
            ["Who processes it", "Document text and questions go to AI providers to index, rank and answer. Your name and email are not sent to them."],
            ["How long it stays", "PDFs stay until you delete them. Signing out doesn't remove anything."],
            ["Saved questions", "Your latest 100 answers are kept so you can reopen them. Delete them or turn saving off on the Saved page. Deleting a PDF removes the answers that cite it."],
            ["Ratings", "Rating an answer saves only right or wrong. Your question, the answer and the names of its sources go to the developer only if you press Send, and are deleted after 90 days."],
          ].map(([term, detail]) => (
            <div key={term} className="grid gap-1 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">{term}</dt>
              <dd className="text-ink-secondary">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-ink-muted"><a className="underline underline-offset-2 hover:text-ink" href="/privacy.html">Privacy policy</a></p>
        {usage.account_id ? (
          <details className="mt-3 text-[13px] text-ink-muted">
            <summary className="cursor-pointer hover:text-ink">Account ID</summary>
            <p className="mt-2">Identifies your workspace on the server. It can't be used to sign in.</p>
            <code className="mt-1.5 block select-all break-all rounded-md bg-surface-muted px-3 py-2 font-mono text-[12px] text-ink">{usage.account_id}</code>
          </details>
        ) : null}
      </section>

      {deleteAccount ? <DeleteAccount documents={used.documents} processing={used.pending > 0} onDelete={deleteAccount} /> : null}
    </div>
  );
}

function DeleteAccount({ documents, processing, onDelete }: { documents: number; processing: boolean; onDelete: () => Promise<void> }): JSX.Element {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  // Opening a modal focuses its first control, the close button.
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const confirmed = typed.trim().toLowerCase() === "delete";

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!confirmed || busy) return;
    setBusy(true);
    setError("");
    try {
      await onDelete();
    } catch (failure) {
      const message = failure instanceof Error ? cleanError(failure.message) : "";
      // The server may have accepted the request before the connection was lost.
      setError(/timed out|network error/i.test(message) || !message
        ? "We lost the connection, so some PDFs may already be deleted. Try again to finish." : message);
      setBusy(false);
    }
  }

  return (
    <section className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6" aria-labelledby="delete-heading">
      <div className="max-w-lg">
        <h2 id="delete-heading" className="text-[16px] font-semibold">Delete account</h2>
        <p className="mt-1 text-sm leading-6 text-ink-secondary">
          {processing ? "A PDF is still processing. You can delete your account when it finishes."
            : "Removes your PDFs, everything made from them, and your sign-in record. This can't be undone."}
        </p>
      </div>
      <button type="button" className="btn-secondary text-danger" disabled={processing} onClick={() => { setTyped(""); setError(""); setOpen(true); }}>
        <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete account
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} dismissible={!busy} icon={Trash2} iconTone="danger" title="Delete your account?"
        description={<>This permanently deletes {documents ? `your ${plural(documents, "PDF")}, with ${documents === 1 ? "its" : "their"} search index, concept maps and corrections` : "your library"}, and the name and email used to sign in.</>}>
        <form onSubmit={(event) => void submit(event)}>
          <label className="label" htmlFor={inputId}>Type <strong className="font-semibold text-ink">delete</strong> to confirm</label>
          <input ref={input} id={inputId} className="field mt-1.5 h-10" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={busy} />
          {error ? <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
          <p role="status" className="mt-3 min-h-[1.25rem] text-meta text-ink-muted">{busy ? "Deleting your library. This can take up to a minute; keep this tab open." : ""}</p>
          <div className="mt-3 flex justify-end gap-2">
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setOpen(false)}>Keep account</button>
            <button type="submit" className="btn-danger" disabled={!confirmed || busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
              {busy ? "Deleting…" : "Delete account"}
            </button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
