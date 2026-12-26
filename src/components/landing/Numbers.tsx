import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { cn } from "@/lib/utils";

type Kind = "node" | "refused" | "trap";
interface State { label: string; filled: number; reading: string }
interface Exhibit { kind: Kind; total: number; extra?: { count: number; reading: string }; states: State[]; title: string; meta: string; href: string }

/**
 * Evaluation results as unit charts: every mark is one test question, so the
 * size of each test is as visible as its score.
 */
export function Numbers({ repo }: { repo: string }): JSX.Element {
  const exhibits: Exhibit[] = [
    {
      kind: "node", total: 18, title: "Prerequisite questions with every needed page found",
      states: [
        { label: "Search by meaning", filled: 6, reading: "Search alone misses pages that never mention the topic being asked about." },
        { label: "Follow the concept map", filled: 18, reading: "Following prerequisites two steps back finds the pages the wording can't." },
      ],
      meta: "18 supported questions, retrieval only, map drawn by hand", href: `${repo}/evaluation/graph-context-2026-11-27/README.md`,
    },
    {
      kind: "trap", total: 15, title: "Trick questions that got past the evidence check",
      states: [
        { label: "Before the figure check", filled: 9, reading: "Each one asks for a number the PDFs never give. A close-looking page was enough to let it through." },
        { label: "After", filled: 1, reading: "Now a cited page has to contain the figure. One “how long” question still slips by." },
      ],
      meta: "15 unanswerable questions, rules tuned with some of them visible", href: `${repo}/evaluation/missing-value-2026-11-27/README.md`,
    },
    {
      kind: "refused", total: 17, extra: { count: 5, reading: "5 unanswerable, all refused" }, title: "Original benchmark, sources complete",
      states: [{ label: "", filled: 17, reading: "The same result with search alone, one step of the map, or two." }],
      meta: "22 questions, retrieval only", href: `${repo}/evaluation/ablation-reference-graph-evidence.md`,
    },
  ];
  return (
    <section aria-labelledby="evaluation-heading" className="border-t border-line">
      <div className="mx-auto w-[min(100%-2.5rem,1200px)] py-20 sm:py-28">
        <h2 id="evaluation-heading" className="max-w-[14ch] font-serif text-[clamp(40px,6vw,76px)] font-medium leading-[1.02] tracking-[-0.025em]">Small, honest numbers.</h2>
        <p className="mt-5 max-w-[34rem] text-[17px] leading-8 text-ink-secondary">Every mark below is one test question. The tests are small and written by the developer. Whether people find the answers right hasn't been measured yet.</p>
        <div className="mt-14 sm:mt-20">{exhibits.map((exhibit) => <Row key={exhibit.title} {...exhibit} />)}</div>
      </div>
    </section>
  );
}

function Row({ kind, total, extra, states, title, meta, href }: Exhibit): JSX.Element {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -30% 0px" });
  const reduced = useReducedMotion();
  const last = states.length - 1;
  const [at, setAt] = useState(0);
  const touched = useRef(false);
  // Show the "before" long enough to read, then the change. A click takes over.
  useEffect(() => {
    if (!seen || !last) return undefined;
    if (reduced) { setAt(last); return undefined; }
    const timer = window.setTimeout(() => { if (!touched.current) setAt(last); }, 1100);
    return () => window.clearTimeout(timer);
  }, [seen, last, reduced]);
  const state = states[at];
  const shown = useCount(seen ? state.filled : 0, Boolean(reduced));
  return (
    <article ref={ref} className="grid gap-x-12 gap-y-6 border-t border-line py-10 sm:py-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <div>
        <p className="tabular font-serif font-medium leading-[0.86] tracking-[-0.04em]" aria-label={`${state.filled} of ${total}`}>
          <span className={cn("text-[clamp(96px,13vw,176px)] transition-colors duration-300", kind === "trap" ? (at ? "text-ink" : "text-danger") : "text-accent")} aria-hidden="true">{shown}</span>
          <span className="ml-3 text-[clamp(22px,2.4vw,32px)] tracking-[-0.01em] text-ink-muted" aria-hidden="true">of {total}</span>
        </p>
        <h3 className="mt-4 max-w-[22rem] text-[18px] font-semibold leading-7">{title}</h3>
      </div>
      <div className="flex flex-col">
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4" aria-hidden="true">
          <span className="flex max-w-[34rem] flex-wrap gap-3 sm:gap-3.5">
            {Array.from({ length: total }, (_unused, index) => (
              <i key={index} className={cn("unit", `unit-${kind}`, seen && index < state.filled && "unit-on")} style={{ transitionDelay: `${(index % 18) * 32}ms` }} />
            ))}
          </span>
          {extra ? (
            <span className="flex flex-wrap items-center gap-3 sm:gap-3.5">
              {Array.from({ length: extra.count }, (_unused, index) => <i key={index} className={cn("unit unit-no", seen && "unit-on")} style={{ transitionDelay: `${600 + index * 60}ms` }} />)}
              <span className="text-sm text-ink-secondary">{extra.reading}</span>
            </span>
          ) : null}
        </div>
        {extra ? <span className="sr-only">{extra.reading}</span> : null}
        {last ? (
          <div role="group" aria-label={`${title}: compare`} className="mt-7 flex flex-wrap gap-x-7 gap-y-2">
            {states.map((item, index) => (
              <button key={item.label} type="button" aria-pressed={index === at} onClick={() => { touched.current = true; setAt(index); }}
                className={cn("min-h-9 border-b-2 text-[15px] font-semibold transition-colors duration-150", index === at ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink")}>
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
        <p className="mt-3 min-h-[3.5rem] max-w-[34rem] text-[16px] leading-7 text-ink-secondary" aria-live={touched.current ? "polite" : "off"}>{state.reading}</p>
        <a href={href} target="_blank" rel="noreferrer" className="group mt-auto inline-flex w-fit items-center gap-1.5 pt-3 text-[13.5px] text-ink-muted hover:text-accent">
          {meta}. See the method and misses <ArrowUpRight className="h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

function useCount(target: number, instant: boolean): number {
  const [value, setValue] = useState(instant ? target : 0);
  const from = useRef(0);
  useEffect(() => {
    if (instant) { setValue(target); return undefined; }
    const start = performance.now(), origin = from.current;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 720);
      const next = Math.round(origin + (target - origin) * (1 - (1 - t) ** 3));
      from.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, instant]);
  return value;
}
