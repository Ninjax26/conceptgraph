import { LogOut } from "lucide-react";

import { useReviewerSession } from "@/components/SessionContext";
import { megabytes, resetTime } from "@/lib/usage";
import { Avatar, UsageMeter } from "./UsageMeter";

export function AccountView({ onLibrary }: { onLibrary: () => void }): JSX.Element | null {
  const { usage, name, email, endSession } = useReviewerSession();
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
            <UsageMeter label="Uploads" used={used.uploads} limit={limits.uploads} note="Retries and published page corrections count too." />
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
          ].map(([term, detail]) => (
            <div key={term} className="grid gap-1 py-3.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="font-medium">{term}</dt>
              <dd className="text-ink-secondary">{detail}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-ink-muted"><a className="underline underline-offset-2 hover:text-ink" href="/privacy.html">Privacy policy, including how to ask for account deletion</a></p>
      </section>
    </div>
  );
}
