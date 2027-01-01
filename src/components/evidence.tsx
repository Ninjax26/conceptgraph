import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight } from "lucide-react";

import { linkCitations, parseCitationHref } from "@/lib/citations";
import { formatMath, markedFormula } from "@/lib/math";
import { cn } from "@/lib/utils";

import { Formula } from "@/components/Formula";
import { CitationMarker, pageLabel, type EvidenceSource } from "@/components/citation-marker";

export { CitationMarker, pageLabel };
export type { EvidenceSource };

/* ---------- Answer body: safe Markdown with interactive citations ---------- */

const Citations = createContext<{ byIndex: Map<number, EvidenceSource>; activeIndex?: number | null; onCitation?: (index: number) => void }>({ byIndex: new Map() });

function LinkedCitation({ index }: { index: number }): JSX.Element {
  const { byIndex, activeIndex, onCitation } = useContext(Citations);
  return <CitationMarker source={byIndex.get(index)} active={activeIndex === index} onSelect={onCitation} />;
}

// Defined once: new component identities would remount every citation on each
// render, dropping keyboard focus and any click that was under way.
const ANSWER_COMPONENTS: Components = {
  a: ({ node: _node, href, children, ...props }) => {
    const citation = parseCitationHref(href);
    if (citation) return <LinkedCitation index={citation.index} />;
    const external = href?.startsWith("http");
    return <a href={href} {...props} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>{children}</a>;
  },
  code: ({ node: _node, children, ...props }) => {
    const formula = typeof children === "string" ? markedFormula(children) : null;
    return formula ? <Formula {...formula} /> : <code {...props}>{children}</code>;
  },
  table: ({ node: _node, ...props }) => (
    <div className="my-4 overflow-x-auto rounded-lg border border-line">
      <table className="m-0 w-full min-w-[30rem] border-collapse text-left text-[13px]" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => <th className="border-b border-line bg-surface-muted px-3 py-2 font-semibold" {...props} />,
  td: ({ node: _node, ...props }) => <td className="border-b border-line px-3 py-2 align-top leading-5 last:border-b-0" {...props} />,
};
const ANSWER_PLUGINS = [remarkGfm];

export function AnswerBody({ answer, sources, activeIndex, onCitation }: {
  answer: string;
  sources: EvidenceSource[];
  activeIndex?: number | null;
  onCitation?: (index: number) => void;
}): JSX.Element {
  const { markdown } = useMemo(() => linkCitations(formatMath(answer), sources.length), [answer, sources.length]);
  const byIndex = useMemo(() => new Map(sources.map((source) => [source.index, source])), [sources]);
  return (
    <div className="answer-prose">
      <Citations.Provider value={{ byIndex, activeIndex, onCitation }}>
        <ReactMarkdown remarkPlugins={ANSWER_PLUGINS} components={ANSWER_COMPONENTS}>{markdown}</ReactMarkdown>
      </Citations.Provider>
    </div>
  );
}

/* ---------- Source cards ---------- */

export function SourceCard({ source, active, onFocus, idPrefix }: {
  source: EvidenceSource;
  active?: boolean;
  onFocus?: (index: number) => void;
  idPrefix: string;
}): JSX.Element {
  const ref = useRef<HTMLElement>(null);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    if (!active || !ref.current) return;
    ref.current.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setFlash((value) => value + 1);
  }, [active]);
  return (
    <article
      ref={ref}
      id={`${idPrefix}-source-${source.index}`}
      aria-current={active ? "true" : undefined}
      onClick={() => onFocus?.(source.index)}
      className={cn("passage", active && "passage-on")}
    >
      <header className="flex items-center gap-2.5">
        <span className="passage-number">{source.index}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink-muted" title={source.documentName}>{source.documentName}</span>
        <span className="shrink-0 font-mono text-[12px] text-ink-muted tabular">{pageLabel(source.pageNumber)}</span>
      </header>
      {source.section ? <p className="mt-3 font-serif text-[18px] font-medium leading-snug">{source.section}</p> : null}
      <blockquote key={flash} className="mt-2 font-serif text-[15px] leading-[1.62] text-ink-secondary">
        <span className={cn("pen", active && "pen-on")}>{source.passage}</span>
      </blockquote>
      {source.note ? <p className="mt-2 text-meta leading-5 text-ink-muted">{source.note}</p> : null}
      {source.onView ? (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); source.onView?.(); }}
          className="btn-ghost btn-sm -ml-2 mt-1.5 text-accent hover:text-accent"
          aria-label={`Open the page for source ${source.index}: ${source.documentName}, ${source.pageNumber ? `page ${source.pageNumber}` : "passage"}`}
        >
          Open the page <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </article>
  );
}

export function SourceList({ sources, activeIndex, onFocus, idPrefix, empty }: {
  sources: EvidenceSource[];
  activeIndex?: number | null;
  onFocus?: (index: number) => void;
  idPrefix: string;
  empty?: ReactNode;
}): JSX.Element {
  if (sources.length === 0) return <>{empty ?? null}</>;
  return (
    <ol className="space-y-4" aria-label="Cited sources">
      {sources.map((source) => (
        <li key={source.index}>
          <SourceCard source={source} active={activeIndex === source.index} onFocus={onFocus} idPrefix={idPrefix} />
        </li>
      ))}
    </ol>
  );
}

/** Compact row of citation markers, used when the answer text carries no inline labels. */
export function CitationRow({ sources, activeIndex, onCitation, label = "Sources" }: {
  sources: EvidenceSource[];
  activeIndex?: number | null;
  onCitation?: (index: number) => void;
  label?: string;
}): JSX.Element | null {
  if (!sources.length) return null;
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-1 gap-y-1.5 text-meta text-ink-muted">
      <span className="mr-1">{label}</span>
      {sources.map((source) => <CitationMarker key={source.index} source={source} active={activeIndex === source.index} onSelect={onCitation} />)}
    </p>
  );
}
