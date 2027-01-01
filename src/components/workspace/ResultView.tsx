import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle, ArrowRight, Check, ChevronDown, Copy, FileSearch, GitBranch, Info, RotateCw, ShieldAlert, Sparkles, Timer, UploadCloud,
} from "lucide-react";

import { AnswerBody, CitationRow, SourceList, type EvidenceSource } from "@/components/evidence";
import { RateAnswer } from "@/components/workspace/RateAnswer";
import { savedDay } from "@/components/workspace/SavedView";
import { Stack } from "@/components/table/Stack";
import { IndeterminateBar, StatusBadge } from "@/components/ui/primitives";
import { isRefusal } from "@/lib/citations";
import { retrievalSummary } from "@/lib/retrievalStatus";
import { cleanError, formatProviderReason } from "@/lib/uploadLabels";
import type { CourseSummary, QueryResponse, RetrievalMode } from "@/services/api";
import type { SavedQuestion } from "@/services/savedAnswers";

export const MODE_LABEL: Record<string, string> = {
  vector_only: "Vector only",
  one_hop: "One hop",
  two_hop: "Two hops",
  visualization_only: "Course graph only",
};

const EVIDENCE_LABEL: Record<QueryResponse["confidence"]["level"], { label: string; tone: "success" | "accent" | "warning" | "danger" }> = {
  high: { label: "Strong evidence", tone: "success" },
  medium: { label: "Moderate evidence", tone: "accent" },
  low: { label: "Limited evidence", tone: "warning" },
  insufficient: { label: "Insufficient evidence", tone: "danger" },
};

export function ResultView({
  response, question, courseId, isLoading, loadingMode, queryStage, error, onRetry, sources, activeCitation, onCitation, course, starters, onStarter, onUpload, preparing,
  savedAt, onAskAgain, recent, onOpenSaved, onAllSaved,
}: {
  response: QueryResponse | null;
  question: string;
  courseId: string;
  isLoading: boolean;
  loadingMode: RetrievalMode;
  queryStage?: string;
  error: string | null;
  onRetry: () => void;
  sources: EvidenceSource[];
  activeCitation: number | null;
  onCitation: (index: number) => void;
  course: CourseSummary | undefined;
  starters: string[] | null;
  onStarter: (text: string) => void;
  onUpload: () => void;
  /** A PDF is being processed and nothing is searchable yet. */
  preparing: boolean;
  /** Set when this answer was reopened rather than just written. */
  savedAt: string | null;
  /** Absent when today's questions are used up. */
  onAskAgain?: () => void;
  recent: SavedQuestion[];
  onOpenSaved: (id: string) => void;
  onAllSaved: () => void;
}): JSX.Element {
  if (isLoading && !response) return <LoadingState stage={queryStage} question={question} mode={loadingMode} />;
  if (error && !response) return <ErrorState error={error} onRetry={onRetry} />;
  if (!response) return <WelcomeState course={course} starters={starters} onStarter={onStarter} onUpload={onUpload} preparing={preparing} recent={recent} onOpenSaved={onOpenSaved} onAllSaved={onAllSaved} />;

  const refused = isRefusal(response.answer, response.sources.length) || response.confidence.level === "insufficient" && response.sources.length === 0;
  const meta = response.graph_metadata;
  const actualMode = meta.retrieval_mode ?? meta.requested_mode;
  const fellBack = Boolean(meta.fallback_reason);
  const evidence = EVIDENCE_LABEL[response.confidence.level];
  const overview = response.generation_metadata.provider_used === "course_overview";
  const fallbackAnswer = response.generation_metadata.provider_used === "evidence_fallback";

  return (
    <motion.article
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto w-full max-w-[46rem] px-5 pb-10 pt-7 sm:px-8"
      aria-labelledby="answer-question"
    >
      <h2 id="answer-question" tabIndex={-1} className="outline-none font-serif text-[clamp(26px,2.7vw,38px)] font-medium leading-[1.12] tracking-[-0.018em]">{question}</h2>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {overview ? <StatusBadge tone="accent" icon={FileSearch} title="No AI wrote this answer">Quoted from your PDFs</StatusBadge> : <StatusBadge tone="neutral" icon={GitBranch} title="Retrieval mode actually used">
          {MODE_LABEL[actualMode ?? ""] ?? "Retrieval"}{fellBack ? " (fallback)" : ""}
        </StatusBadge>}
        {fellBack ? <StatusBadge tone="warning" icon={AlertTriangle}>Graph unavailable, used vector search</StatusBadge> : null}
        {!refused && !overview ? <StatusBadge tone={evidence.tone} icon={FileSearch}>{evidence.label}</StatusBadge> : null}
        {fallbackAnswer ? <StatusBadge tone="info" icon={Info}>Excerpts, not a generated answer</StatusBadge> : null}
      </div>

      {savedAt ? (
        <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-6 text-ink-muted">
          Saved {/day$/.test(savedDay(savedAt)) ? savedDay(savedAt).toLowerCase() : `on ${savedDay(savedAt)}`}. PDFs added since then aren't part of it.
          {onAskAgain ? <button type="button" className="btn-ghost btn-sm -my-1" onClick={onAskAgain}><RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Ask again</button> : null}
        </p>
      ) : null}
      {error ? <p role="alert" className="mt-4 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{cleanError(error)}</p> : null}

      {refused ? (
        <div className="mt-5 rounded-lg border border-warning/30 bg-warning-soft/50 p-4">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-warning"><ShieldAlert className="h-4 w-4" aria-hidden="true" /> Not enough evidence</p>
          <p className="mt-1.5 text-[15px] leading-7">{response.confidence.reason || "No retrieved passage met the evidence threshold."}</p>
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm leading-6 text-ink-secondary">
            <li>Ask about one topic, using words from the documents.</li>
            <li>Inspect any passages below to see what was checked.</li>
            <li>Upload a document that covers this topic.</li>
          </ul>
          {meta.question_returned === true ? <p className="mt-3 text-sm font-medium">This didn't use one of today's questions.</p>
            : meta.question_returned === false ? <p className="mt-3 text-sm text-ink-secondary">This counted toward today's questions. The first few refusals each day don't.</p> : null}
        </div>
      ) : response.answer ? (
        <div className="relative mt-5">
          <AnswerBody answer={response.answer} sources={sources} activeIndex={activeCitation} onCitation={onCitation} />
          <CopyButton text={response.answer} />
        </div>
      ) : (
        <p className="mt-5 rounded-md bg-surface-muted px-3 py-2.5 text-sm text-ink-secondary">
          The AI provider returned no answer text. The retrieved evidence is below; try the question again.
        </p>
      )}

      {overview ? (
        <p className="mt-5 text-[13px] leading-5 text-ink-muted">
          Each sentence is quoted word for word. The order comes from the concept map, which AI extracted, so check it against your syllabus.
          {meta.question_returned ? " This didn't use one of today's questions." : ""}
        </p>
      ) : null}
      {!refused && sources.length && !/\[Source\s+\d/i.test(response.answer) ? (
        <CitationRow sources={sources} activeIndex={activeCitation} onCitation={onCitation} label="Evidence used" />
      ) : null}

      {!isLoading && response.answer ? (
        <RateAnswer response={response} question={question} courseId={courseId} kind={refused ? "refusal" : overview ? "overview" : "answer"} />
      ) : null}

      {sources.length ? (
        <section className="mt-8 xl:hidden" aria-labelledby="inline-evidence">
          <h3 id="inline-evidence" className="text-[15px] font-semibold">{refused ? "Passages checked" : "Evidence"}</h3>
          <div className="mt-3"><SourceList sources={sources} activeIndex={activeCitation} onFocus={onCitation} idPrefix="inline" /></div>
        </section>
      ) : null}

      <Diagnostics response={response} />
    </motion.article>
  );
}

function CopyButton({ text }: { text: string }): JSX.Element {
  const [state, setState] = useState<"idle" | "copied" | "blocked">("idle");
  return (
    <div className="mt-3 flex items-center gap-2">
      <button
        type="button"
        className="btn-ghost btn-sm -ml-2"
        onClick={() => {
          navigator.clipboard.writeText(text)
            .then(() => { setState("copied"); window.setTimeout(() => setState("idle"), 1600); })
            .catch(() => setState("blocked"));
        }}
      >
        {state === "copied" ? <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {state === "copied" ? "Copied" : "Copy answer"}
      </button>
      <span role="status" className="text-meta text-ink-muted">{state === "blocked" ? "Clipboard access was blocked; select the text to copy it." : ""}</span>
    </div>
  );
}

function Diagnostics({ response }: { response: QueryResponse }): JSX.Element {
  const meta = response.graph_metadata;
  const timings = { ...(meta.timings ?? {}) };
  const provider = response.generation_metadata;
  const rows: Array<[string, string]> = [
    ["Retrieval", retrievalSummary(meta)],
    ["Evidence", `${response.sources.length} passage${response.sources.length === 1 ? "" : "s"} passed the evidence check${response.confidence.score ? ` · score ${response.confidence.score.toFixed(2)}` : ""}`],
    ["Answer provider", provider.provider_used === "course_overview"
      ? "None: sentences are quoted from your PDFs"
      : provider.provider_used === "not_attempted"
      ? "Not called: retrieval evidence was insufficient"
      : provider.provider_used === "evidence_fallback"
        ? "None: retrieved excerpts shown instead"
        : `${provider.provider_used}${provider.failover_used ? " (failover used)" : ""}${provider.failover_reason ? ` · primary: ${formatProviderReason(provider.failover_reason)}` : ""}`],
  ];
  if (meta.graph_expansion) {
    rows.push(["Graph expansion", meta.graph_expansion.anchor_match_found
      ? `${meta.graph_expansion.one_hop_count} direct, ${meta.graph_expansion.two_hop_count} foundational prerequisites`
      : "No question concepts matched the graph"]);
  }
  if (meta.candidates) {
    rows.push(["Candidates", `${meta.candidates.merged_count ?? meta.candidates.dense_count ?? "?"} of limit ${meta.candidates.candidate_limit}${meta.candidates.identifier_lookup_used ? " · identifier lookup used" : ""}`]);
  }
  if (timings.hosted_rerank_failed) {
    rows.push(["Ranking", "Backup ranker used, because the usual one was unavailable. It is slower."]);
  }
  const timingOrder = ["graph_ms", "vector_ms", "retrieval_total_ms", "rerank_ms", "evidence_ms", "generation_ms", "query_processing_ms"];
  const timingEntries = timingOrder.filter((key) => typeof timings[key] === "number").map((key) => [key.replace(/_ms$/, "").replace(/_/g, " "), timings[key]] as const);
  const graphSteps = ([["connect and count", "graph_totals_ms"], ["concept names", "graph_concept_names_ms"],
    ["question search", "graph_expansion_ms"], ["course map", "graph_course_graph_ms"]] as const)
    .filter(([, key]) => typeof timings[key] === "number");
  return (
    <details className="group mt-8 rounded-lg border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-toolbar font-medium text-ink-secondary hover:text-ink">
        <Timer className="h-4 w-4" aria-hidden="true" /> How this answer was produced
        <ChevronDown className="ml-auto h-4 w-4 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-line px-3.5 py-3">
        <dl className="grid gap-x-4 gap-y-2 text-[13px] sm:grid-cols-[9rem_1fr]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-ink-muted">{label}</dt>
              <dd className="text-ink-secondary">{value}</dd>
            </div>
          ))}
        </dl>
        {timingEntries.length ? (
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 font-mono text-[11.5px] text-ink-muted">
            {timingEntries.map(([label, value]) => <span key={label} className="tabular">{label} <span className="text-ink-secondary">{Math.round(value)} ms</span></span>)}
          </div>
        ) : null}
        {timings.graph_ms > 1 ? (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11.5px] text-ink-muted">
            <span>graph steps:</span>
            {graphSteps.map(([label, key]) => <span key={key} className="tabular">{label} <span className="text-ink-secondary">{Math.round(timings[key])} ms</span></span>)}
            {graphSteps.length < 4 ? <span>{graphSteps.length ? "others" : "all"} cached or not needed</span> : null}
          </div>
        ) : null}
      </div>
    </details>
  );
}

function LoadingState({ question, mode, stage }: { stage?: string; question: string; mode: RetrievalMode }): JSX.Element {
  return (
    <div className="mx-auto w-full max-w-[46rem] px-5 pt-7 sm:px-8" aria-busy="true">
      <h2 className="font-serif text-[clamp(26px,2.7vw,38px)] font-medium leading-[1.12] tracking-[-0.018em] text-ink-secondary">{question}</h2>
      <div role="status" className="mt-4 flex items-center gap-2 text-meta text-ink-muted">
        <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        {stage || `Retrieving evidence with ${MODE_LABEL[mode].toLowerCase()}…`}
      </div>
      <IndeterminateBar className="mt-3" label="Answer in progress" />
      <div className="mt-6 space-y-3" aria-hidden="true">
        <div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-[94%]" /><div className="skeleton h-4 w-[88%]" />
        <div className="skeleton h-4 w-[60%]" />
        <div className="skeleton mt-6 h-24 w-full rounded-lg" />
      </div>
    </div>
  );
}

function ErrorState({ error, onRetry }: { error: string; onRetry: () => void }): JSX.Element {
  return (
    <div className="mx-auto w-full max-w-[46rem] px-5 pt-10 sm:px-8">
      <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft/60 p-4">
        <p className="flex items-center gap-2 font-semibold text-danger"><AlertTriangle className="h-4 w-4" aria-hidden="true" /> The question couldn't be answered</p>
        <p className="mt-1 text-sm leading-6 text-ink-secondary">{cleanError(error)}</p>
        <button type="button" className="btn-secondary btn-sm mt-3" onClick={onRetry}><RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> Try again</button>
      </div>
    </div>
  );
}

function WelcomeState({ course, starters, onStarter, onUpload, preparing, recent, onOpenSaved, onAllSaved }: {
  course: CourseSummary | undefined; starters: string[] | null; onStarter: (text: string) => void; onUpload: () => void; preparing: boolean;
  recent: SavedQuestion[]; onOpenSaved: (id: string) => void; onAllSaved: () => void;
}): JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-[46rem] flex-col px-5 pb-10 pt-9 sm:px-8 sm:pt-12">
      <div className="flex items-start gap-8 sm:gap-12">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-[clamp(32px,3.6vw,50px)] font-medium leading-[1.05] tracking-[-0.022em]">
            {course ? course.course_name : preparing ? "Your PDF is being prepared" : "Start with a course PDF"}
          </h2>
          {course ? (
            <p className="tabular mt-4 text-[17px] leading-8 text-ink-secondary">
              {[[course.ready_documents, "PDF"], [course.processed_chunk_count, "passage"], [course.graph_node_count, "concept"]].map(([value, noun], index) => (
                <span key={noun}>{index ? (index === 2 ? " and " : ", ") : ""}<strong className="font-serif text-[23px] font-medium text-ink">{value}</strong> {noun}{value === 1 ? "" : "s"}</span>
              ))} ready to answer from. Every answer cites its page.
            </p>
          ) : (
            <p className="mt-4 max-w-lg text-[16px] leading-7 text-ink-secondary">
              {preparing ? "You can ask questions as soon as its text is indexed. The concept map can take a little longer."
                : "Upload lecture notes, a textbook chapter or a syllabus. You'll be able to ask about it once its text is indexed."}
            </p>
          )}
        </div>
        <Stack count={course?.ready_documents ?? 1} title={course?.course_name} className="mt-3 hidden w-[118px] shrink-0 sm:block" />
      </div>
      {course ? (
        <>
          {recent.length ? (
            <section className="mt-10" aria-labelledby="recent-questions">
              <div className="flex items-baseline justify-between gap-4">
                <h3 id="recent-questions" className="text-[14px] font-semibold">Your last questions</h3>
                <button type="button" onClick={onAllSaved} className="text-[13px] text-accent underline underline-offset-2">All saved questions</button>
              </div>
              <ul className="mt-1.5 divide-y divide-line border-b border-line">
                {recent.map((saved) => (
                  <li key={saved.id}>
                    <button type="button" onClick={() => onOpenSaved(saved.id)} className="group flex w-full items-baseline justify-between gap-4 py-3.5 text-left">
                      <span className="line-clamp-2 min-w-0 break-words font-serif text-[20px] leading-snug transition-colors duration-100 group-hover:text-accent">{saved.question}</span>
                      <span className="shrink-0 text-[13px] text-ink-muted">{savedDay(saved.saved_at)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-meta text-ink-muted">Opening one shows the saved answer. It doesn't use one of today's questions.</p>
            </section>
          ) : null}
          {starters === null || starters.length ? <>
          <p className="mt-10 text-[14px] font-semibold">Questions from your concept map</p>
          <div className="mt-1.5 divide-y divide-line border-b border-line" aria-busy={starters === null}>
            {starters === null ? [0, 1, 2].map((row) => <div key={row} className="py-4"><div className="skeleton h-6 w-3/4" /></div>) : starters.map((starter) => (
              <button key={starter} type="button" onClick={() => onStarter(starter)} className="group flex w-full items-center justify-between gap-4 py-3.5 text-left font-serif text-[20px] leading-snug text-ink transition-colors duration-100 hover:text-accent">
                {starter}
                <ArrowRight className="h-5 w-5 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="mt-3 text-meta text-ink-muted">Choosing one fills the question box. Nothing is sent until you ask.</p>
          </> : (
            <p className="mt-8 max-w-lg text-sm leading-6 text-ink-secondary">Ask about one topic at a time, using words from your PDF. For example, “What is photosynthesis?”</p>
          )}
        </>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {preparing
            ? <IndeterminateBar className="w-full max-w-sm" label="Preparing your PDF" />
            : <button type="button" className="btn-primary btn-lg" onClick={onUpload}><UploadCloud className="h-4 w-4" aria-hidden="true" /> Upload a PDF</button>}
          <a href="/sample" data-route className="btn-ghost btn-lg">Look at the sample</a>
        </div>
      )}
    </div>
  );
}
