import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface SheetPage { file: string; page: number; title: string; text: string; scanned?: boolean }
export interface SheetMark { quote: string; id: number; on: boolean; lit?: boolean }

export const pageKey = (file: string, page: number): string => `${file}#${page}`;

/** Text with each quote wrapped in a highlighter stroke. Overlapping quotes share the first stroke. */
export function MarkedText({ text, marks }: { text: string; marks: SheetMark[] }): JSX.Element {
  const flat = text.split(/\s+/).join(" ").trim();
  const spans = marks.map((mark) => ({ ...mark, start: flat.indexOf(mark.quote) })).filter((mark) => mark.start >= 0)
    .sort((a, b) => a.start - b.start);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const mark of spans) {
    if (mark.start < at) continue;
    parts.push(flat.slice(at, mark.start));
    parts.push(
      <mark key={mark.id} data-mark={mark.id} className={cn("pen", mark.on && "pen-on", mark.lit && "pen-lit")}>
        {mark.quote}
      </mark>,
    );
    at = mark.start + mark.quote.length;
  }
  parts.push(flat.slice(at));
  return <>{parts}</>;
}

/** One course page as paper. `mini` is the same page seen from across the table. */
export function Sheet({ page, marks = [], mini, className, style }: {
  page: SheetPage; marks?: SheetMark[]; mini?: boolean; className?: string; style?: CSSProperties;
}): JSX.Element {
  if (mini) {
    return (
      <span className={cn("sheet sheet-mini", page.scanned && "sheet-scan", className)} style={style} aria-hidden="true">
        <span className="sheet-mini-title">{page.title}</span>
        <span className="sheet-mini-text">{page.text}</span>
      </span>
    );
  }
  return (
    <span className={cn("sheet sheet-full", page.text.length < 500 && "sheet-short", page.scanned && "sheet-scan", className)} style={style}>
      <span className="sheet-head"><span className="truncate">{page.file}</span><span>{page.page}</span></span>
      <span className="sheet-title">{page.title}</span>
      <span className="sheet-text">
        {page.text.split(/\n\s*\n/).map((paragraph, index) => <span key={index} className="block"><MarkedText text={paragraph} marks={marks} /></span>)}
      </span>
      {page.scanned ? <span className="sheet-foot">Scanned page</span> : null}
    </span>
  );
}
