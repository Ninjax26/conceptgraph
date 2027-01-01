import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Check, Loader2, X } from "lucide-react";

import { useReviewerSession } from "@/components/SessionContext";
import { cleanError } from "@/lib/uploadLabels";
import { cn } from "@/lib/utils";
import type { QueryResponse } from "@/services/api";
import { rateAnswer, type Reason, type Verdict } from "@/services/feedback";

type Kind = "answer" | "overview" | "refusal";
interface Rating { id: string; verdict?: Verdict; sent?: boolean }

// Keyed by the answer itself, so a rating survives a trip to the library and back.
const ratings = new WeakMap<QueryResponse, Rating>();

const COPY: Record<Kind, { ask: string; yes: string; no: string; yesVerdict: Verdict; reasons: Array<[Reason, string]>; comment: string }> = {
  answer: {
    ask: "Was this right?", yes: "Yes", no: "No", yesVerdict: "right", comment: "What should it say? (optional)",
    reasons: [["incorrect", "It's incorrect"], ["incomplete", "Something is missing"], ["wrong_page", "It cites the wrong page"], ["other", "Something else"]],
  },
  overview: {
    ask: "Are these the main topics?", yes: "Yes", no: "No", yesVerdict: "right", comment: "Which topics should be here? (optional)",
    reasons: [["incomplete", "A topic is missing"], ["incorrect", "A topic doesn't belong"], ["wrong_page", "It cites the wrong page"], ["other", "Something else"]],
  },
  refusal: {
    ask: "Is the answer in your PDFs?", yes: "Yes, it is", no: "No, it isn't", yesVerdict: "wrong", comment: "Where is it? A page number helps. (optional)",
    reasons: [["should_answer", "It should have answered"]],
  },
};

export function RateAnswer({ response, question, courseId, kind }: {
  response: QueryResponse; question: string; courseId: string; kind: Kind;
}): JSX.Element | null {
  const { usage } = useReviewerSession();
  // Absent for shared demos and while an older API release is still running.
  if (!usage?.account_id || !courseId) return null;
  if (!ratings.has(response)) ratings.set(response, { id: response.answer_id ?? crypto.randomUUID() });
  return <Rate key={ratings.get(response)!.id} rating={ratings.get(response)!} {...{ response, question, courseId, kind }} />;
}

function Rate({ rating, response, question, courseId, kind }: {
  rating: Rating; response: QueryResponse; question: string; courseId: string; kind: Kind;
}): JSX.Element {
  const copy = COPY[kind];
  const [verdict, setVerdict] = useState(rating.verdict);
  const [sent, setSent] = useState(Boolean(rating.sent));
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>(copy.reasons[0][0]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useEffect(() => { if (open) form.current?.scrollIntoView({ block: "nearest" }); }, [open]);

  async function save(next: Verdict, report?: { reason: Reason; comment: string; question: string }): Promise<boolean> {
    const before = rating.verdict;
    setVerdict(next);
    setError("");
    setBusy(true);
    try {
      await rateAnswer(rating.id, courseId, response, kind === "refusal", next, report);
      rating.verdict = next;
      rating.sent = Boolean(report) || (next === "wrong" && Boolean(rating.sent));
      setSent(rating.sent);
      return true;
    } catch (failure) {
      setVerdict(before);
      setError(failure instanceof Error ? cleanError(failure.message) : "That didn't go through. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function vote(next: Verdict): Promise<void> {
    if (busy) return;
    setOpen(next === "wrong" && !rating.sent);
    if (next !== rating.verdict && !await save(next)) setOpen(false);
  }

  async function send(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (busy || !await save("wrong", { reason, comment: comment.trim(), question })) return;
    setOpen(false);
    window.requestAnimationFrame(() => thanks.current?.focus());
  }

  const option = (label: string, value: Verdict, yes: boolean) => (
    <button type="button" aria-pressed={verdict === value} aria-disabled={busy || undefined} onClick={() => void vote(value)}
      className={cn("rate-choice", verdict === value && "rate-choice-on")}>
      {yes ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}{label}
    </button>
  );

  return (
    <section className="mt-6 border-t border-line pt-4" aria-labelledby={`${id}-ask`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 id={`${id}-ask`} className="font-serif text-[18px] font-medium">{copy.ask}</h3>
        <div className="flex gap-1.5" role="group" aria-labelledby={`${id}-ask`}>
          {option(copy.yes, copy.yesVerdict, true)}
          {option(copy.no, copy.yesVerdict === "right" ? "wrong" : "right", false)}
        </div>
        <p ref={thanks} tabIndex={-1} role="status" className="text-[13px] text-ink-muted outline-none">
          {verdict && !busy && !error ? (sent ? "Sent. Thank you." : "Counted. Thank you.") : ""}
        </p>
      </div>
      {error ? <p role="alert" className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
      {open ? (
        <form ref={form} onSubmit={(event) => void send(event)} className="rise-in mt-4 scroll-mb-4 rounded-lg border border-line bg-surface p-4">
          {copy.reasons.length > 1 ? (
            <fieldset>
              <legend className="text-sm font-medium">What's wrong with it?</legend>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {copy.reasons.map(([value, label]) => (
                  <label key={value} className={cn("rate-choice cursor-pointer", reason === value && "rate-choice-on")}>
                    <input type="radio" name={`${id}-reason`} value={value} checked={reason === value} onChange={() => setReason(value)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <label htmlFor={`${id}-comment`} className={cn("block text-sm font-medium", copy.reasons.length > 1 && "mt-4")}>{copy.comment}</label>
          <textarea id={`${id}-comment`} value={comment} maxLength={1000} rows={2} onChange={(event) => setComment(event.target.value)} className="field mt-1.5 min-h-[64px] w-full resize-y py-2 text-[15px] leading-6" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-[25rem] text-[12.5px] leading-5 text-ink-muted">
              Sending shares this question, the answer and its sources' names and pages with the developer. It's deleted after 90 days, or sooner if you delete the PDF.
            </p>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>Don't send</button>
              <button type="submit" className="btn-primary btn-sm" disabled={busy}>
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null} Send
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </section>
  );
}
