import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Columns3, Loader2 } from "lucide-react";

import { useReviewerSession } from "@/components/SessionContext";
import { MODE_LABEL } from "@/components/workspace/ResultView";
import { cleanError } from "@/lib/uploadLabels";
import { left, plural } from "@/lib/usage";
import { cn } from "@/lib/utils";
import { sendQuery, type QueryResponse, type RetrievalMode } from "@/services/api";

const MODES: RetrievalMode[] = ["vector_only", "one_hop", "two_hop"];
type Column = { status: "idle" | "running" | "done" | "error"; result?: QueryResponse; error?: string };

const sourceKey = (source: QueryResponse["sources"][number]) => `${source.document_name}#${source.page_number ?? "?"}`;

/**
 * Deliberate side-by-side comparison. Each mode is a separate live query (it
 * can call the answer provider), run one after another only when requested.
 */
export function CompareModes({ question, courseId, existing }: {
  question: string;
  courseId: string;
  existing: { mode: RetrievalMode; result: QueryResponse } | null;
}): JSX.Element | null {
  // Session refreshes recreate the wrapper without changing the answer.
  const existingMode = existing?.mode;
  const existingResult = existing?.result;
  const [columns, setColumns] = useState<Record<RetrievalMode, Column>>(() => initial(existingMode, existingResult));
  const [running, setRunning] = useState(false);
  const version = useRef(0);
  const { usage } = useReviewerSession();

  useEffect(() => {
    version.current += 1;
    setColumns(initial(existingMode, existingResult));
    setRunning(false);
  }, [question, courseId, existingMode, existingResult]);

  if (!question || !courseId) return null;
  const pending = MODES.filter((mode) => columns[mode].status !== "done");

  const questionsLeft = usage ? left(usage, "questions") : Infinity;

  async function run(): Promise<void> {
    const current = ++version.current;
    setRunning(true);
    for (const mode of pending) {
      setColumns((value) => ({ ...value, [mode]: { status: "running" } }));
      try {
        const result = await sendQuery(question, courseId, mode, undefined, false);
        if (current !== version.current) return;
        setColumns((value) => ({ ...value, [mode]: { status: "done", result } }));
      } catch (error) {
        if (current !== version.current) return;
        setColumns((value) => ({ ...value, [mode]: { status: "error", error: error instanceof Error ? cleanError(error.message) : "Request failed" } }));
      }
    }
    if (current === version.current) setRunning(false);
  }

  const counts = new Map<string, number>();
  MODES.forEach((mode) => {
    new Set((columns[mode].result?.sources ?? []).map(sourceKey)).forEach((key) => counts.set(key, (counts.get(key) ?? 0) + 1));
  });
  const doneCount = MODES.filter((mode) => columns[mode].status === "done").length;

  return (
    <details className="group mt-3 rounded-lg border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 text-toolbar font-medium text-ink-secondary hover:text-ink">
        <Columns3 className="h-4 w-4" aria-hidden="true" /> Compare retrieval modes
        <span className="text-meta font-normal text-ink-muted">{doneCount}/3 run</span>
        <ChevronDown className="ml-auto h-4 w-4 transition-transform duration-150 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-line p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-meta leading-5 text-ink-muted">
            Runs this question again in the other modes and shows what changed. No winner is scored.
            {usage && pending.length ? <> Uses {plural(pending.length, "question")}; you have {questionsLeft} left today.</> : null}
          </p>
          <button type="button" className="btn-secondary btn-sm" disabled={running || pending.length === 0 || questionsLeft < pending.length} onClick={() => void run()}>
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
            {pending.length === 0 ? "All modes run" : running ? "Running…" : `Run ${pending.length} ${pending.length === 1 ? "mode" : "modes"}`}
          </button>
        </div>
        <div className="mt-3 grid gap-2.5 md:grid-cols-3" aria-live="polite">
          {MODES.map((mode) => {
            const column = columns[mode];
            const result = column.result;
            const meta = result?.graph_metadata;
            const used = meta?.retrieval_mode ?? meta?.requested_mode;
            return (
              <section key={mode} aria-label={MODE_LABEL[mode]} className="min-w-0 rounded-md border border-line bg-surface-muted/40 p-3">
                <header className="flex items-center gap-1.5">
                  <h3 className="text-[13px] font-semibold">{MODE_LABEL[mode]}</h3>
                  {column.status === "running" ? <Loader2 className="ml-auto h-3.5 w-3.5 animate-spin text-ink-muted motion-reduce:animate-none" aria-label="Running" /> : null}
                  {column.status === "done" ? <Check className="ml-auto h-3.5 w-3.5 text-success" aria-label="Done" /> : null}
                </header>
                {column.status === "error" ? <p className="mt-2 text-meta text-danger">{column.error}</p> : null}
                {column.status === "idle" ? <p className="mt-2 text-meta text-ink-muted">Not run yet</p> : null}
                {result && meta ? (
                  <>
                    <p className="mt-1 text-[11.5px] text-ink-muted">
                      {meta.fallback_reason ? <span className="inline-flex items-center gap-1 text-warning"><AlertTriangle className="h-3 w-3" aria-hidden="true" /> Fell back to {MODE_LABEL[used ?? "vector_only"]?.toLowerCase()}</span> : <>Ran as {MODE_LABEL[used ?? mode]?.toLowerCase()}</>}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted tabular">
                      retrieval {fmt(meta.timings?.retrieval_total_ms)} · total {fmt(meta.timings?.query_processing_ms)}
                    </p>
                    <p className="mt-1 text-[11.5px] text-ink-muted">
                      {result.sources.length} sources · {meta.displayed_nodes} concepts
                      {meta.graph_expansion?.anchor_match_found ? ` · +${meta.graph_expansion.one_hop_count + meta.graph_expansion.two_hop_count} prerequisites` : ""}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {result.sources.map((source, index) => {
                        const unique = (counts.get(sourceKey(source)) ?? 0) === 1 && doneCount > 1;
                        return (
                          <li key={`${source.source_id}-${index}`} className={cn("flex items-center gap-1.5 rounded px-1.5 py-1 text-[12px]", unique ? "bg-highlight/60" : "")}>
                            <span className="font-mono text-[11px] text-ink-muted">{index + 1}</span>
                            <span className="min-w-0 flex-1 truncate" title={source.document_name}>{source.document_name}</span>
                            <span className="shrink-0 font-mono text-[11px] text-ink-muted">{source.page_number ? `p. ${source.page_number}` : "—"}</span>
                            {unique ? <span className="sr-only">(only in this mode)</span> : null}
                          </li>
                        );
                      })}
                      {result.sources.length === 0 ? <li className="text-meta text-ink-muted">No passage passed the evidence check.</li> : null}
                    </ul>
                  </>
                ) : null}
              </section>
            );
          })}
        </div>
        {doneCount > 1 ? <p className="mt-2 text-[11.5px] text-ink-muted"><span className="mr-1 inline-block h-2.5 w-4 rounded-sm bg-highlight align-middle" aria-hidden="true" />Source page cited by only one mode.</p> : null}
      </div>
    </details>
  );
}

function initial(mode?: RetrievalMode, result?: QueryResponse): Record<RetrievalMode, Column> {
  const columns = { vector_only: { status: "idle" }, one_hop: { status: "idle" }, two_hop: { status: "idle" } } as Record<RetrievalMode, Column>;
  if (mode && result) columns[mode] = { status: "done", result };
  return columns;
}

function fmt(value: number | undefined): string {
  return typeof value === "number" ? `${Math.round(value)} ms` : "—";
}
