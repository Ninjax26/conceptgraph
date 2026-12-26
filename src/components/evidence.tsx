import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUpRight } from "lucide-react";

import { linkCitations, parseCitationHref } from "@/lib/citations";
import { formatMath } from "@/lib/math";
import { cn } from "@/lib/utils";

import { CitationMarker, pageLabel, type EvidenceSource } from "@/components/citation-marker";

export { CitationMarker, pageLabel };
export type { EvidenceSource };

/* ---------- Answer body: safe Markdown with interactive citations ---------- */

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
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node: _node, href, children, ...props }) => {
            const citation = parseCitationHref(href);
            if (citation) {
              return <CitationMarker source={byIndex.get(citation.index)} active={activeIndex === citation.index} onSelect={onCitation} />;
            }
            const external = href?.startsWith("http");
            return <a href={href} {...props} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>{children}</a>;
          },
          table: ({ node: _node, ...props }) => (
            <div className="my-4 overflow-x-auto rounded-lg border border-line">
              <table className="m-0 w-full min-w-[30rem] border-collapse text-left text-[13px]" {...props} />
            </div>
          ),
          th: ({ node: _node, ...props }) => <th className="border-b border-line bg-surface-muted px-3 py-2 font-semibold" {...props} />,
          td: ({ node: _node, ...props }) => <td className="border-b border-line px-3 py-2 align-top leading-5 last:border-b-0" {...props} />,
        }}
      >
        {markdown}
      </ReactMarkdown>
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
      className={cn(
        "group relative rounded-lg border bg-surface p-3.5 transition-[border-color,box-shadow] duration-150",
        active ? "border-accent/60 shadow-[0_0_0_3px_rgb(var(--accent)/0.12)]" : "border-line hover:border-line-control/70",
      )}
    >
      <header className="flex items-start gap-2.5">
        <span className={cn("mt-0.5 grid h-6 min-w-6 shrink-0 place-items-center rounded-[6px] px-1 font-mono text-[12px] font-semibold",
          active ? "bg-accent text-accent-foreground" : "bg-accent-soft text-accent")}>{source.index}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-ink" title={source.documentName}>{source.documentName}</p>
          <p className="text-meta text-ink-muted">
            <span className="font-mono tabular">{pageLabel(source.pageNumber)}</span>
            {source.section ? <> · <span>{source.section}</span></> : null}
          </p>
        </div>
      </header>
      <blockquote key={flash} className={cn("mt-2.5 border-l-2 pl-3 text-[13.5px] leading-6 transition-colors duration-150", active ? "border-accent text-ink" : "border-line text-ink-secondary")}>
        <span className={cn(active && "evidence-mark")}>{source.passage}</span>
      </blockquote>
      {source.note ? <p className="mt-2 text-meta leading-5 text-ink-muted">{source.note}</p> : null}
      {source.onView ? (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); source.onView?.(); }}
          className="btn-ghost btn-sm -ml-2 mt-1.5 text-accent hover:text-accent"
          aria-label={`View source ${source.index}: ${source.documentName}, ${source.pageNumber ? `page ${source.pageNumber}` : "passage"}`}
        >
          View source <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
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
    <ol className="space-y-2.5" aria-label="Cited sources">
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
