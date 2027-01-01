import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, RefreshCw, RotateCcw } from "lucide-react";

import { MODE_LABEL } from "@/components/workspace/ResultView";
import { Segmented, Spinner } from "@/components/ui/primitives";
import { cleanError } from "@/lib/uploadLabels";
import { plural } from "@/lib/usage";
import { getFeedback, resolveReport, type Counts, type FeedbackPage, type FeedbackReport, type Reason } from "@/services/feedback";

const REASON: Record<Reason, string> = {
  incorrect: "Incorrect", incomplete: "Something missing", wrong_page: "Wrong page", should_answer: "Should have answered", other: "Something else",
};
/** Beyond this the marks stop being countable, so the words carry the number alone. */
const MOST_MARKS = 120;

/** The site owner's page: what people said about answers, and the ones to fix. */
export function FeedbackView(): JSX.Element {
  const [page, setPage] = useState<FeedbackPage | null>(null);
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const version = useRef(0);

  const load = useCallback(async () => {
    const current = ++version.current;
    setError("");
    try {
      const next = await getFeedback(resolved);
      if (current === version.current) setPage(next);
    } catch (failure) {
      if (current === version.current) setError(failure instanceof Error ? cleanError(failure.message) : "Feedback couldn't be loaded.");
    }
  }, [resolved]);
  useEffect(() => { void load(); return () => { version.current += 1; }; }, [load]);

  async function move(report: FeedbackReport): Promise<void> {
    setNote("");
    try {
      await resolveReport(report.id, !report.resolved);
      setNote(report.resolved ? "Moved back to open." : "Marked as fixed.");
      await load();
    } catch (failure) {
      setError(failure instanceof Error ? cleanError(failure.message) : "That didn't save. Try again.");
    }
  }

  const others = page?.others;
  const answers = others ? others.right + others.wrong : 0;
  const refusals = others ? others.refused_right + others.refused_wrong : 0;
  return (
    <div>
      <div className="lapis-band">
        <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 lg:py-14">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <h1 className="max-w-[16ch] font-serif text-[clamp(38px,5vw,64px)] font-medium leading-[1.03] tracking-[-0.025em]">
              {!others ? "Feedback" : answers ? <>{others.right} of {answers} rated {answers === 1 ? "answer was" : "answers were"} right.</> : "No answers rated yet."}
            </h1>
            <button type="button" className="table-tool" onClick={() => void load()}><RefreshCw className="h-4 w-4" aria-hidden="true" /> Refresh</button>
          </div>
          {others ? (
            <>
              <Marks right={others.right} wrong={others.wrong} />
              <p className="mt-6 max-w-[38rem] text-[15.5px] leading-7 opacity-90">
                {others.people ? `From ${plural(others.people, "person").replace("persons", "people")}, not counting you. ` : "Your own ratings aren't counted here. "}
                {refusals ? `${others.refused_right} of ${refusals} rated ${refusals === 1 ? "refusal was" : "refusals were"} fair: the answer wasn't in the PDFs. ` : ""}
                {answers > 0 && answers < 30 ? "That's too few to quote as a score." : ""}
              </p>
              <Yours counts={page.yours} />
            </>
          ) : null}
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl px-5 pb-16 pt-8 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-[28px] font-medium tracking-[-0.015em]">Reports</h2>
          <Segmented label="Which reports" value={resolved ? "done" : "open"} onChange={(value) => { setNote(""); setPage(null); setResolved(value === "done"); }}
            options={[{ value: "open", label: page ? `Open ${page.open_reports}` : "Open" }, { value: "done", label: "Fixed" }]} />
        </div>
        <p role="status" className="mt-1 min-h-[1.25rem] text-[13px] text-ink-muted">{note}</p>
        {error ? <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
        {!page && !error ? <Spinner className="mt-10" label="Loading feedback" /> : null}
        {page && !page.reports.length ? (
          <p className="mt-6 max-w-lg text-[15px] leading-7 text-ink-secondary">
            {resolved ? "Nothing here yet. Reports you mark as fixed move to this list." : "No open reports. When someone says an answer is wrong and chooses to send it, it appears here."}
          </p>
        ) : null}
        <ol className="mt-3 divide-y divide-line">
          {page?.reports.map((report) => <li key={report.id}><Report report={report} onMove={() => move(report)} /></li>)}
        </ol>
      </div>
    </div>
  );
}

function Marks({ right, wrong }: { right: number; wrong: number }): JSX.Element | null {
  if (!right && !wrong || right + wrong > MOST_MARKS) return null;
  return (
    <div className="mt-8 flex max-w-[46rem] flex-wrap gap-2" aria-hidden="true">
      {Array.from({ length: right + wrong }, (_unused, index) => <i key={index} className={index < right ? "vote vote-right" : "vote"} />)}
    </div>
  );
}

function Yours({ counts }: { counts: Counts }): JSX.Element | null {
  const total = counts.right + counts.wrong + counts.refused_right + counts.refused_wrong;
  return total ? <p className="mt-2 text-[13.5px] opacity-80">You rated {total} yourself, {counts.wrong + counts.refused_wrong} of them wrong.</p> : null;
}

function Report({ report, onMove }: { report: FeedbackReport; onMove: () => Promise<void> }): JSX.Element {
  const [busy, setBusy] = useState(false);
  return (
    <article className="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[minmax(0,1fr)_12rem]">
      <div className="min-w-0">
        <h3 className="break-words font-serif text-[22px] font-medium leading-snug">{report.question}</h3>
        {report.comment ? <p className="mt-2 whitespace-pre-wrap break-words text-[15.5px] leading-7">{report.comment}</p> : null}
        {report.answer && !report.refused ? (
          <details className="group mt-3">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-accent">
              Read the answer <ChevronDown className="h-4 w-4 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
            </summary>
            {/* Shown as plain text: it came from someone else's browser. */}
            <p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-line-control pl-4 text-[14.5px] leading-7 text-ink-secondary">{report.answer}</p>
            {report.sources.length ? (
              <ol className="mt-3 space-y-1 font-mono text-[12px] text-ink-muted">
                {report.sources.map((source, index) => <li key={index} className="break-all">{index + 1}. {source.document}{source.page ? `, p. ${source.page}` : ""}</li>)}
              </ol>
            ) : null}
          </details>
        ) : null}
      </div>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2 text-[13px] leading-5 text-ink-muted md:flex-col">
        <p><span className="block font-semibold text-ink">{REASON[report.reason] ?? report.reason}</span>
          <span className="break-words">{report.course_name}</span><br />
          <time dateTime={report.at}>{new Date(report.at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</time>{report.yours ? ", sent by you" : ""}</p>
        <p>{report.refused ? "Refused" : report.provider === "course_overview" ? "Course overview" : `${report.provider}, ${(MODE_LABEL[report.retrieval_mode] ?? report.retrieval_mode).toLowerCase()}, ${report.confidence} evidence`}</p>
        <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => { setBusy(true); void onMove().finally(() => setBusy(false)); }}>
          {report.resolved ? <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          {report.resolved ? "Reopen" : "Mark as fixed"}<span className="sr-only">: {report.question}</span>
        </button>
      </div>
    </article>
  );
}
