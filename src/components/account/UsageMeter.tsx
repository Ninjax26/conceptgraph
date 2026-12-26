import { cn } from "@/lib/utils";

/** One allowance. The bar turns amber near the limit; the text always carries the numbers. */
export function UsageMeter({ label, used, limit, value, note, className }: {
  label: string; used: number; limit: number; value?: string; note?: string; className?: string;
}): JSX.Element {
  const share = limit > 0 ? Math.min(1, used / limit) : 0;
  const text = value ?? `${used} of ${limit}`;
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        <span className={cn("tabular text-[13px]", share >= 1 ? "font-semibold text-warning" : "text-ink-secondary")}>{text}</span>
      </div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} aria-valuetext={text}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-hover">
        <div className={cn("h-full rounded-full transition-[width] duration-200 ease-out", share >= 0.8 ? "bg-warning" : "bg-accent")}
          style={{ width: `${used > 0 ? Math.max(3, share * 100) : 0}%` }} />
      </div>
      {note ? <p className="mt-1 text-[12px] leading-5 text-ink-muted">{note}</p> : null}
    </div>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }): JSX.Element {
  const words = name.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "")).toUpperCase() || "?";
  return (
    <span aria-hidden="true" className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-[12px] font-semibold text-accent-foreground", className)}>
      {initials}
    </span>
  );
}
