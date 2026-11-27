import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { LoaderCircle, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/* ---------- Segmented control (radio group with roving focus) ---------- */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
  hint?: string;
}

export function Segmented<T extends string>({
  label, options, value, onChange, disabled, className, fullWidth,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  className?: string;
  fullWidth?: boolean;
}): JSX.Element {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!delta && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
      : (index + (delta ?? 0) + options.length) % options.length;
    refs.current[next]?.focus();
    onChange(options[next].value);
  };
  return (
    <div role="radiogroup" aria-label={label} className={cn("segmented", fullWidth && "flex w-full", className)}>
      {options.map((option, index) => {
        const Icon = option.icon;
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            ref={(node) => { refs.current[index] = node; }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            title={option.hint}
            onKeyDown={(event) => move(event, index)}
            onClick={() => onChange(option.value)}
            className={cn("segmented-item disabled:cursor-not-allowed disabled:opacity-60", fullWidth && "flex-1")}
          >
            {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Tabs (tablist with arrow keys; panels owned by caller) ---------- */

export interface TabItem<T extends string> { value: T; label: string; icon?: LucideIcon; count?: number }

export function Tabs<T extends string>({
  label, items, value, onChange, idPrefix, className,
}: {
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  idPrefix: string;
  className?: string;
}): JSX.Element {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const onKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + items.length) % items.length;
    refs.current[next]?.focus();
    onChange(items[next].value);
  };
  return (
    <div role="tablist" aria-label={label} className={cn("flex items-center gap-1", className)}>
      {items.map((item, index) => {
        const Icon = item.icon;
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => { refs.current[index] = node; }}
            id={`${idPrefix}-tab-${item.value}`}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${item.value}`}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(event) => onKey(event, index)}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative inline-flex min-h-9 items-center gap-1.5 rounded-md px-2.5 text-toolbar font-medium transition-colors duration-100",
              selected ? "text-ink" : "text-ink-muted hover:bg-surface-hover hover:text-ink",
            )}
          >
            {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
            {item.label}
            {item.count !== undefined ? (
              <span className={cn("tabular rounded px-1 text-[11px]", selected ? "bg-accent-soft text-accent" : "bg-surface-muted text-ink-muted")}>{item.count}</span>
            ) : null}
            {selected ? <span aria-hidden="true" className="absolute inset-x-2 -bottom-[7px] h-0.5 rounded-full bg-accent" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Status badge: icon + text + semantic tint ---------- */

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export function StatusBadge({ tone = "neutral", icon: Icon, children, className, title }: {
  tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string; title?: string;
}): JSX.Element {
  return (
    <span className={cn(`badge-${tone}`, className)} title={title}>
      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
      <span className="truncate">{children}</span>
    </span>
  );
}

/* ---------- Dialog on the native <dialog> element ---------- */

export function Dialog({
  open, onClose, title, description, children, size = "md", dismissible = true, icon: Icon, iconTone = "accent",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  dismissible?: boolean;
  icon?: LucideIcon;
  iconTone?: Tone;
}): JSX.Element | null {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      previous?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const width = { sm: "max-w-sm", md: "max-w-md", lg: "max-w-2xl", xl: "max-w-6xl" }[size];
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => { event.preventDefault(); if (dismissible) onClose(); }}
      onClick={(event) => { if (dismissible && event.target === ref.current) onClose(); }}
      className={cn(
        "dialog-shell m-auto w-[calc(100%-1.5rem)] overflow-visible rounded-xl bg-transparent p-0 text-ink backdrop:bg-[rgb(12_12_14/0.5)] backdrop:backdrop-blur-[2px]",
        width,
      )}
    >
      <div className="rise-in max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-line bg-surface p-5 shadow-overlay sm:p-6">
        <div className="flex items-start gap-3">
          {Icon ? (
            <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-lg", `badge-${iconTone}`, "rounded-lg px-0 py-0")}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-[18px] font-semibold leading-snug tracking-[-0.01em]">{title}</h2>
            {description ? <div id={descriptionId} className="mt-1 text-sm leading-6 text-ink-secondary">{description}</div> : null}
          </div>
          {dismissible ? (
            <button type="button" className="icon-btn -mr-1.5 -mt-1.5" aria-label="Close dialog" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </dialog>
  );
}

/* ---------- Empty and loading states ---------- */

export function EmptyState({ icon: Icon, title, detail, action, tone = "neutral", className }: {
  icon?: LucideIcon; title: string; detail?: ReactNode; action?: ReactNode; tone?: Tone; className?: string;
}): JSX.Element {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      {Icon ? (
        <span className={cn("mb-3 grid h-10 w-10 place-items-center rounded-full", tone === "neutral" ? "bg-surface-muted text-ink-muted" : `badge-${tone} px-0`)}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {detail ? <div className="mt-1 max-w-sm text-sm leading-6 text-ink-secondary">{detail}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Spinner({ className, label }: { className?: string; label?: string }): JSX.Element {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center gap-2">
      <LoaderCircle className={cn("h-4 w-4 animate-spin motion-reduce:animate-none", className)} aria-hidden="true" />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function IndeterminateBar({ className, label }: { className?: string; label: string }): JSX.Element {
  return <div role="progressbar" aria-label={label} className={cn("progress-indeterminate h-1 rounded-full bg-accent/15", className)} />;
}

export function Kbd({ children }: { children: ReactNode }): JSX.Element {
  return <kbd className="rounded border border-line bg-surface-muted px-1 font-mono text-[11px] text-ink-muted">{children}</kbd>;
}
