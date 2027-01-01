import { useMemo, useRef, useState } from "react";
import { ArrowRight, Loader2, Search, Trash2 } from "lucide-react";

import { Dialog, Spinner } from "@/components/ui/primitives";
import { cleanError } from "@/lib/uploadLabels";
import { plural } from "@/lib/usage";
import { cn } from "@/lib/utils";
import { clearAnswers, removeAnswer, setSaving, type SavedList, type SavedQuestion } from "@/services/savedAnswers";

/** "Today", "Yesterday" or a date, in the reader's own time zone. */
export function savedDay(value: string, now = new Date()): string {
  const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const then = new Date(value);
  const ago = Math.round((day(now) - day(then)) / 86_400_000);
  if (ago <= 0) return "Today";
  if (ago === 1) return "Yesterday";
  return then.toLocaleDateString(undefined, { day: "numeric", month: "long", ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}

/** Every question this person can reopen, newest first. Opening one asks nothing. */
export function SavedView({ saved, error, opening, onOpen, onChange, onRetry, onAsk }: {
  saved: SavedList | null; error: string; opening: string | null;
  onOpen: (id: string) => void; onChange: (next: SavedList) => void; onRetry: () => void; onAsk: () => void;
}): JSX.Element {
  const [search, setSearch] = useState("");
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState("");
  const [failure, setFailure] = useState("");
  const [note, setNote] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const words = search.trim().toLowerCase();
  const days = useMemo(() => {
    const groups: Array<{ day: string; answers: SavedQuestion[] }> = [];
    for (const answer of saved?.answers ?? []) {
      if (words && !`${answer.question} ${answer.course_name}`.toLowerCase().includes(words)) continue;
      const day = savedDay(answer.saved_at);
      if (groups[groups.length - 1]?.day === day) groups[groups.length - 1].answers.push(answer); else groups.push({ day, answers: [answer] });
    }
    return groups;
  }, [saved, words]);

  async function change(key: string, work: () => Promise<void>, next: (list: SavedList) => SavedList, done: string): Promise<boolean> {
    if (!saved || busy) return false;
    setBusy(key); setFailure(""); setNote("");
    try {
      await work();
      onChange(next(saved));
      setNote(done);
      // The button that was pressed goes with the question.
      if (key !== "saving") window.requestAnimationFrame(() => status.current?.focus());
      return true;
    } catch (problem) {
      setFailure(problem instanceof Error ? cleanError(problem.message) : "That didn't work. Try again.");
      return false;
    } finally {
      setBusy("");
    }
  }

  const count = saved?.answers.length ?? 0;
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 lg:py-12">
      <h1 className="font-serif text-[clamp(34px,3.6vw,48px)] font-medium leading-[1.05] tracking-[-0.022em]">Saved questions</h1>
      <p className="mt-3 max-w-xl text-[15.5px] leading-7 text-ink-secondary">Open one to see the same answer and its pages again. It doesn't use one of today's questions.</p>

      {saved ? (
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-line py-3">
          {count > 5 ? (
            <div className="relative min-w-[13rem] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <label className="sr-only" htmlFor="saved-search">Find a saved question</label>
              <input id="saved-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a question or course" className="field h-10 pl-9" />
            </div>
          ) : null}
          <button type="button" role="switch" aria-checked={saved.saving} disabled={Boolean(busy)} className="group inline-flex min-h-10 items-center gap-2.5 text-sm font-medium"
            onClick={() => void change("saving", () => setSaving(!saved.saving), (list) => ({ ...list, saving: !list.saving }), saved.saving ? "New answers won't be saved." : "New answers will be saved.")}>
            <span aria-hidden="true" className={cn("relative h-5 w-9 rounded-full border transition-colors duration-150", saved.saving ? "border-accent bg-accent" : "border-line-control bg-surface-muted")}>
              <span className={cn("absolute top-[2px] h-3.5 w-3.5 rounded-full transition-[left] duration-150", saved.saving ? "left-[18px] bg-accent-foreground" : "left-[2px] bg-line-control")} />
            </span>
            Save new answers
          </button>
          {count ? <button type="button" className="btn-ghost btn-sm ml-auto text-danger hover:text-danger" disabled={Boolean(busy)} onClick={() => setClearing(true)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete all</button> : null}
        </div>
      ) : null}
      <p ref={status} tabIndex={-1} role="status" className="mt-2 min-h-[1.25rem] text-[13px] text-ink-muted outline-none">{note}</p>
      {failure || error ? (
        <p role="alert" className="mt-2 flex flex-wrap items-center gap-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{failure || error}
          {error && !saved ? <button type="button" className="btn-secondary btn-sm" onClick={onRetry}>Try again</button> : null}</p>
      ) : null}
      {!saved && !error ? <Spinner className="mt-10" label="Loading saved questions" /> : null}

      {saved && !count ? (
        <div className="mt-8 max-w-lg">
          <p className="text-[15.5px] leading-7 text-ink-secondary">{saved.saving ? "Nothing here yet. Ask a question, and its answer stays here with its sources." : "Saving is off, so answers disappear when you leave the page."}</p>
          <button type="button" className="btn-primary mt-5" onClick={onAsk}>Ask a question</button>
        </div>
      ) : null}
      {count && !days.length ? <p className="mt-8 text-[15px] text-ink-secondary">No saved question contains “{search.trim()}”.</p> : null}

      {days.map(({ day, answers }) => (
        <section key={day} className="mt-5 [&+section]:mt-9" aria-label={day}>
          <h2 className="text-[14px] font-semibold text-ink-secondary">{day}</h2>
          <ul className="mt-1 divide-y divide-line border-b border-line">
            {answers.map((answer) => (
              <li key={answer.id} className="flex items-center gap-2">
                <button type="button" onClick={() => onOpen(answer.id)} disabled={opening === answer.id} className="group flex min-w-0 flex-1 items-center justify-between gap-4 py-4 text-left">
                  <span className="min-w-0">
                    <span className="block break-words font-serif text-[20px] leading-snug transition-colors duration-100 group-hover:text-accent">{answer.question}</span>
                    <span className="mt-1 block truncate text-[13px] text-ink-muted">{answer.course_name}, from {plural(answer.documents, "PDF")}</span>
                  </span>
                  {opening === answer.id ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-ink-muted motion-reduce:animate-none" aria-label="Opening" />
                    : <ArrowRight className="h-5 w-5 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />}
                </button>
                <button type="button" className="icon-btn h-9 w-9 shrink-0 hover:bg-danger-soft hover:text-danger" aria-label={`Delete saved question: ${answer.question}`} disabled={Boolean(busy)}
                  onClick={() => void change(answer.id, () => removeAnswer(answer.id), (list) => ({ ...list, answers: list.answers.filter((item) => item.id !== answer.id) }), "Deleted.")}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {count >= (saved?.limit ?? Infinity) ? <p className="mt-6 text-[13px] text-ink-muted">The newest {saved?.limit} are kept. Older ones make room for new ones.</p> : null}

      <Dialog open={clearing} onClose={() => setClearing(false)} dismissible={!busy} icon={Trash2} iconTone="danger" title={`Delete ${plural(count, "saved question")}?`}
        description="Your PDFs and courses stay. This can't be undone.">
        {failure ? <p role="alert" className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{failure}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={Boolean(busy)} onClick={() => setClearing(false)}>Keep them</button>
          <button type="button" className="btn-danger" disabled={Boolean(busy)} onClick={() => void change("all", clearAnswers, (list) => ({ ...list, answers: [] }), "All saved questions were deleted.").then((done) => { if (done) setClearing(false); })}>
            {busy === "all" ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null} Delete all
          </button>
        </div>
      </Dialog>
    </div>
  );
}
