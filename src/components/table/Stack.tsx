import { cn } from "@/lib/utils";

/** A pile of paper, one sheet per PDF (up to five). Decorative; counts are always written out too. */
export function Stack({ count, title, className }: { count: number; title?: string; className?: string }): JSX.Element {
  const sheets = Math.max(1, Math.min(5, count));
  return (
    <span className={cn("stack", className)} aria-hidden="true">
      {Array.from({ length: sheets }, (_unused, index) => {
        const depth = sheets - 1 - index;
        return (
          <span key={index} className="stack-sheet" style={{ transform: `translate(${depth * 7}px, ${depth * -6}px) rotate(${depth * 2.4 - 1.2}deg)` }}>
            {depth === 0 ? <><b>{title}</b>{[92, 100, 84, 96, 60].map((width, line) => <i key={line} className={line === 2 ? "stack-mark" : ""} style={{ width: `${width}%` }} />)}</> : null}
          </span>
        );
      })}
    </span>
  );
}
