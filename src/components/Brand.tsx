import { cn } from "@/lib/utils";

/** Three linked concepts; the middle one carries the accent like a selected node. */
export function LogoMark({ className }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8 shrink-0", className)}>
      <rect width="32" height="32" rx="8" className="fill-ink" />
      <path d="M9 21 16 10l7 11" fill="none" strokeWidth="1.8" strokeLinecap="round" className="stroke-highlight" />
      <circle cx="9" cy="21" r="3" className="fill-canvas" />
      <circle cx="16" cy="10" r="3.2" className="fill-[rgb(163_179_255)]" />
      <circle cx="23" cy="21" r="3" className="fill-canvas" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }): JSX.Element {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <LogoMark />
      {compact ? null : <span className="truncate text-[15px] font-semibold tracking-[-0.015em] text-ink">ConceptGraph</span>}
    </span>
  );
}
