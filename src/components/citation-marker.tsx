import { useId, useRef, useState } from "react";
import { FileText } from "lucide-react";

/** A cited passage, normalised from live API sources or prepared sample data. */
export interface EvidenceSource {
  index: number;
  documentName: string;
  pageNumber: number | null;
  section?: string | null;
  passage: string;
  note?: string;
  /** Opens the permitted source page. Omitted when no viewer is available. */
  onView?: () => void;
}

export function pageLabel(page: number | null | undefined): string {
  return typeof page === "number" ? `p. ${page}` : "PDF passage";
}

/* ---------- Inline citation marker with hover / focus preview ---------- */

export function CitationMarker({ source, active, onSelect }: {
  source: EvidenceSource | undefined;
  active?: boolean;
  onSelect?: (index: number) => void;
}): JSX.Element | null {
  const ref = useRef<HTMLButtonElement>(null);
  const tipId = useId();
  const [tip, setTip] = useState<{ left: number; top: number; above: boolean } | null>(null);
  if (!source) return null;
  const name = `Source ${source.index}: ${source.documentName}, ${source.pageNumber ? `page ${source.pageNumber}` : "passage"}`;
  // Fixed positioning escapes scroll-pane clipping; flip below when near the top.
  const show = () => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 288;
    const left = Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 8);
    const above = rect.top > 190;
    setTip({ left, top: above ? rect.top - 8 : rect.bottom + 8, above });
  };
  return (
    <span className="relative inline">
      <button
        ref={ref}
        type="button"
        className="citation"
        data-cite={source.index}
        aria-label={name}
        aria-describedby={tip ? tipId : undefined}
        aria-pressed={active ? true : undefined}
        onClick={() => onSelect?.(source.index)}
        onMouseEnter={show}
        onMouseLeave={() => setTip(null)}
        onFocus={show}
        onBlur={() => setTip(null)}
        onKeyDown={(event) => { if (event.key === "Escape") setTip(null); }}
      >
        {source.index}
      </button>
      {tip ? (
        <span
          id={tipId}
          role="tooltip"
          style={{ left: tip.left, top: tip.top, transform: tip.above ? "translateY(-100%)" : undefined }}
          className="rise-in pointer-events-none fixed z-[95] w-72 rounded-lg border border-line bg-surface p-3 text-left shadow-overlay"
        >
          <span className="flex items-center gap-1.5 text-meta font-medium text-ink-secondary">
            <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{source.documentName}</span>
            <span className="ml-auto shrink-0 font-mono text-[11px] text-ink-muted">{pageLabel(source.pageNumber)}</span>
          </span>
          <span className="mt-1.5 line-clamp-4 block text-[13px] font-normal leading-5 text-ink">{source.passage}</span>
          <span className="mt-2 block text-[11px] font-normal text-ink-muted">Select to inspect this source</span>
        </span>
      ) : null}
    </span>
  );
}
