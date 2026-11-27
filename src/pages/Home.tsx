import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, BookOpen, FileSearch, FileStack, LockKeyhole, ShieldCheck, Waypoints, Wrench } from "lucide-react";

import { LogoMark } from "@/components/Brand";
import { CitationMarker, pageLabel } from "@/components/citation-marker";
import { SAMPLES, sampleFileUrl, sampleSources, useSampleCourse } from "@/lib/sample";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

export default function Home(): JSX.Element {
  return (
    <main className="overflow-x-clip">
      <Hero />
      <HowItWorks />
      <Collections />
      <Principles />
      <footer className="border-t border-line">
        <div className="mx-auto flex w-[min(100%-2.5rem,1160px)] flex-wrap items-center justify-between gap-3 py-6 text-meta text-ink-muted">
          <span className="inline-flex items-center gap-2"><LogoMark className="h-5 w-5" /> ConceptGraph · a source-grounded portfolio project</span>
          <span className="flex flex-wrap gap-4">
            <a className="hover:text-ink" href="https://github.com/Ninjax26/conceptgraph-portfolio" target="_blank" rel="noreferrer">GitHub</a>
            <a className="hover:text-ink" href="https://github.com/Ninjax26/conceptgraph-portfolio/blob/main/evaluation/graph-dependent-findings.md" target="_blank" rel="noreferrer">Evaluation</a>
            <a className="hover:text-ink" href="https://conceptgraph-api.onrender.com/api/v1/ready" target="_blank" rel="noreferrer">API status</a>
          </span>
        </div>
      </footer>
    </main>
  );
}

function Hero(): JSX.Element {
  return (
    <section className="relative border-b border-line">
      <div className="mx-auto grid w-[min(100%-2.5rem,1160px)] items-center gap-12 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-14 lg:py-24">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }} className="min-w-0">
          <p className="eyebrow flex items-center gap-2"><Waypoints className="h-3.5 w-3.5" aria-hidden="true" /> Source-grounded answers for course PDFs</p>
          <h1 className="mt-5 font-serif text-[40px] font-medium leading-[1.04] tracking-[-0.02em] text-ink sm:text-[54px] lg:text-[60px]">
            Understand the connections.
            <br />
            <span className="hero-mark">Verify</span> the answers.
          </h1>
          <p className="mt-5 max-w-[34rem] text-[17px] leading-[1.6] text-ink-secondary">
            Ask questions about your documents, explore how their concepts relate, and trace every answer back to the page it came from.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="/sample" data-route className="btn-ink btn-lg">
              Explore sample <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a href="/dashboard" data-route className="btn-secondary btn-lg">
              <LockKeyhole className="h-4 w-4" aria-hidden="true" /> Open reviewer workspace
            </a>
          </div>
          <p className="mt-5 max-w-[34rem] text-meta leading-5 text-ink-muted">
            The sample needs no sign-in and makes no AI calls. Live processing runs on free-tier hosting, so the first request can take about 30 seconds and quotas are limited.
          </p>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease }} className="min-w-0">
          <HeroPreview />
        </motion.div>
      </div>
    </section>
  );
}

/** A real, prepared example: the answer, its three citations and the concept path. */
function HeroPreview(): JSX.Element {
  const { course, error } = useSampleCourse("course.json");
  const example = course?.saved_examples[0];
  const sources = useMemo(() => sampleSources(course, example), [course, example]);
  const [active, setActive] = useState(2);
  const concepts = example?.concepts ?? [];
  const source = sources[active - 1];

  return (
    <figure className="overflow-hidden rounded-xl border border-line bg-surface shadow-overlay" aria-label="Prepared sample preview">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <span className="badge-neutral"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Prepared sample</span>
        <span className="truncate font-mono text-[11px] text-ink-muted">Computing Foundations · saved answer</span>
      </div>
      {error ? (
        <p className="p-6 text-sm text-ink-secondary">The prepared preview could not load. <a href="/sample" data-route className="text-accent underline">Open the sample</a> instead.</p>
      ) : !example ? (
        <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading prepared sample">
          <div className="skeleton h-4 w-2/3" /><div className="skeleton h-3 w-full" /><div className="skeleton h-3 w-5/6" /><div className="skeleton mt-6 h-24 w-full" />
        </div>
      ) : (
        <>
          <div className="px-5 pb-4 pt-5">
            <p className="eyebrow">Question</p>
            <p className="mt-1 text-[17px] font-semibold tracking-[-0.01em] text-ink">{example.question}</p>
            <p className="mt-3 text-[14.5px] leading-[1.7] text-ink-secondary">
              {example.answer}
              {sources.map((item) => (
                <CitationMarker key={item.index} source={item} active={active === item.index} onSelect={setActive} />
              ))}
            </p>
          </div>
          <div className="graph-field border-y border-line px-4 py-6">
            <div className="mx-auto flex max-w-md items-center" role="group" aria-label="Concept path. Select a concept to read its source.">
              {concepts.map((concept, index) => (
                <div key={concept} className={cn("flex items-center", index < concepts.length - 1 && "flex-1")}>
                  <button
                    type="button"
                    aria-pressed={active === index + 1}
                    onClick={() => setActive(index + 1)}
                    className="group flex flex-col items-center gap-2 rounded-lg px-1 py-1"
                  >
                    <span className={cn(
                      "grid h-11 w-11 place-items-center rounded-full border-2 font-mono text-[11px] font-semibold transition-[background-color,border-color,box-shadow,transform] duration-150",
                      active === index + 1
                        ? "scale-110 border-accent bg-accent text-accent-foreground shadow-[0_0_0_6px_rgb(var(--accent)/0.14)]"
                        : "border-ink-secondary bg-surface text-ink group-hover:border-accent",
                    )}>{index + 1}</span>
                    <span className={cn("text-[13px] font-medium", active === index + 1 ? "text-ink" : "text-ink-secondary")}>{concept}</span>
                  </button>
                  {index < concepts.length - 1 ? (
                    <span aria-hidden="true" className="relative mx-1 mb-6 h-px flex-1 bg-edge">
                      <span className="absolute -right-0.5 -top-[3.5px] h-0 w-0 border-y-[4px] border-l-[7px] border-y-transparent border-l-edge" />
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-[11px] text-ink-muted">Prerequisite of → · prepared illustration from the source lessons</p>
          </div>
          {source ? (
            <div className="px-5 py-4" aria-live="polite">
              <p className="flex items-center gap-2 text-meta text-ink-muted">
                <span className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-accent px-1 font-mono text-[11px] font-semibold text-accent-foreground">{source.index}</span>
                <span className="truncate font-medium text-ink-secondary">{source.documentName}</span>
                <span className="font-mono">{pageLabel(source.pageNumber)}</span>
                <a
                  href={sampleFileUrl(source.documentName, source.pageNumber ?? undefined)}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1 font-medium text-accent hover:underline"
                  aria-label={`Open ${source.documentName}, ${pageLabel(source.pageNumber)}, in a new tab`}
                >Open page <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></a>
              </p>
              <motion.blockquote key={source.index} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease }}
                className="mt-2 line-clamp-3 text-[14px] leading-6 text-ink">
                <span className="evidence-mark">{source.passage}</span>
              </motion.blockquote>
            </div>
          ) : null}
        </>
      )}
    </figure>
  );
}

function HowItWorks(): JSX.Element {
  const steps = [
    {
      icon: FileStack,
      title: "Add documents",
      detail: "PDFs are read page by page, with headings from the layout. Scanned pages fall back to OCR, and every passage keeps its page number.",
      visual: <StepVisualDocs />,
    },
    {
      icon: FileSearch,
      title: "Explore evidence",
      detail: "Answers cite the passages they rely on. Select a citation to read the exact text and open the page. Weak evidence gets a refusal, not a guess.",
      visual: <StepVisualEvidence />,
    },
    {
      icon: Waypoints,
      title: "Follow connections",
      detail: "Concepts link through typed relationships such as Prerequisite of and Part of. Trace a path, then verify each step against its source.",
      visual: <StepVisualGraph />,
    },
  ];
  return (
    <section aria-labelledby="how-heading" className="border-b border-line">
      <div className="mx-auto w-[min(100%-2.5rem,1160px)] py-16 sm:py-20">
        <p className="eyebrow">How it works</p>
        <h2 id="how-heading" className="mt-3 max-w-2xl font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.015em] sm:text-[36px]">From a stack of PDFs to answers you can check.</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, detail, visual }, index) => (
            <li key={title} className="panel flex flex-col overflow-hidden">
              <div className="graph-field h-36 border-b border-line">{visual}</div>
              <div className="p-5">
                <p className="flex items-center gap-2 text-meta text-ink-muted">
                  <span className="font-mono">0{index + 1}</span>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </p>
                <h3 className="mt-2 text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-ink-secondary">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function StepVisualDocs(): JSX.Element {
  return (
    <div aria-hidden="true" className="relative mx-auto h-full w-56">
      {[0, 1, 2].map((offset) => (
        <div key={offset} className="absolute top-6 h-24 w-20 rounded-md border border-line-control/60 bg-surface p-2 shadow-lift"
          style={{ left: `${28 + offset * 52}px`, transform: `rotate(${(offset - 1) * 4}deg)` }}>
          <div className="h-1.5 w-10 rounded bg-ink/70" />
          <div className="mt-2 space-y-1">{[90, 70, 80, 60].map((width, line) => <div key={line} className={cn("h-1 rounded", offset === 1 && line === 1 ? "bg-highlight" : "bg-surface-muted")} style={{ width: `${width}%` }} />)}</div>
          <span className="absolute bottom-1.5 right-2 font-mono text-[9px] text-ink-muted">p.{offset + 1}</span>
        </div>
      ))}
    </div>
  );
}

function StepVisualEvidence(): JSX.Element {
  return (
    <div aria-hidden="true" className="flex h-full flex-col justify-center gap-2 px-8 text-[12.5px] leading-5 text-ink-secondary">
      <p><span className="evidence-mark text-ink">TLS protects data in transit</span> <span className="citation pointer-events-none">2</span></p>
      <div className="h-1.5 w-3/4 rounded bg-surface-muted" />
      <div className="h-1.5 w-2/3 rounded bg-surface-muted" />
      <p className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-1 text-[11px]"><span className="font-mono text-ink-muted">web-foundations.pdf</span><span className="font-mono">p. 2</span></p>
    </div>
  );
}

function StepVisualGraph(): JSX.Element {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 144" className="h-full w-full">
      <defs>
        <marker id="how-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" className="fill-edge" /></marker>
      </defs>
      <g className="stroke-edge" strokeWidth="1.5" fill="none" markerEnd="url(#how-arrow)">
        <path d="M58 92 L104 56" /><path d="M136 56 L182 92" /><path d="M66 100 L172 100" strokeDasharray="4 3" markerEnd="" />
      </g>
      <circle cx="48" cy="100" r="11" className="fill-surface stroke-ink-secondary" strokeWidth="2" />
      <circle cx="120" cy="46" r="14" className="fill-accent stroke-accent" strokeWidth="2" />
      <circle cx="120" cy="46" r="22" className="fill-accent/10" />
      <circle cx="192" cy="100" r="11" className="fill-surface stroke-ink-secondary" strokeWidth="2" />
      <g className="fill-ink-secondary" fontSize="10" fontFamily="var(--font-sans)" textAnchor="middle">
        <text x="48" y="128">Transactions</text><text x="120" y="84">Idempotency</text><text x="192" y="128">Safe retries</text>
      </g>
    </svg>
  );
}

function Collections(): JSX.Element {
  const computing = useSampleCourse(SAMPLES[0].manifest);
  const technical = useSampleCourse(SAMPLES[1].manifest);
  const cards = [
    { ...SAMPLES[0], icon: BookOpen, href: "/sample", data: computing.course },
    { ...SAMPLES[1], icon: Wrench, href: "/sample?course=technical", data: technical.course },
  ];
  return (
    <section aria-labelledby="collections-heading" className="border-b border-line bg-surface-muted/40">
      <div className="mx-auto w-[min(100%-2.5rem,1160px)] py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Prepared collections</p>
            <h2 id="collections-heading" className="mt-3 font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.015em] sm:text-[36px]">Try it without signing in.</h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-ink-secondary">Saved, editorially written answers over real fixture PDFs. They open instantly and are clearly separate from live answers.</p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {cards.map(({ id, title, blurb, icon: Icon, href, data }) => (
            <a key={id} href={href} data-route className="group panel flex items-start gap-4 p-5 transition-[border-color,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:border-line-control hover:shadow-overlay">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[16px] font-semibold text-ink">{title}
                  <ArrowRight className="h-4 w-4 text-ink-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden="true" /></span>
                <span className="mt-1 block text-sm leading-6 text-ink-secondary">{blurb}</span>
                <span className="mt-3 block font-mono text-[11px] text-ink-muted">
                  {data ? `${data.documents.length} PDFs · ${data.saved_examples.length} saved questions` : "Loading…"}
                </span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

function Principles(): JSX.Element {
  const items = [
    { icon: ShieldCheck, title: "Refuses when evidence is thin", detail: "Every passage must pass an evidence check. If none does, you get “Not enough evidence” and the reason, not an invented answer." },
    { icon: FileSearch, title: "Every citation opens its page", detail: "Citations point to the document and page the passage came from. Graph concepts link back to their source too." },
    { icon: Waypoints, title: "Search and graph fail separately", detail: "A document can be searchable before its graph is ready, or without one. The interface says which, instead of hiding it." },
  ];
  return (
    <section aria-labelledby="principles-heading">
      <div className="mx-auto grid w-[min(100%-2.5rem,1160px)] gap-10 py-16 sm:py-20 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div>
          <p className="eyebrow">Design principles</p>
          <h2 id="principles-heading" className="mt-3 font-serif text-[30px] font-medium leading-[1.15] tracking-[-0.015em] sm:text-[36px]">Built to show its work, and its limits.</h2>
          <details className="group mt-6 rounded-lg border border-line bg-surface p-4 text-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
              When does the graph help retrieval?
              <ArrowRight className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 group-open:rotate-90" aria-hidden="true" />
            </summary>
            <div className="mt-3 space-y-2 leading-6 text-ink-secondary">
              <p>
                On a synthetic 22-question fixture (three authored PDFs, November 2026) where a prerequisite lesson never names the concept being asked about, the share of questions with <em>all required source pages</em> after the evidence check rose from <strong className="tabular text-ink">18/54</strong> with vector search to <strong className="tabular text-ink">36/54</strong> with two-hop graph expansion (3 repeats).
              </p>
              <p className="text-meta text-ink-muted">Retrieval only, with an authored reference graph: it does not measure answer accuracy, LLM graph extraction or real course material. The original benchmark was unchanged (17/17).</p>
              <a className="inline-flex items-center gap-1 font-medium text-accent hover:underline" href="https://github.com/Ninjax26/conceptgraph-portfolio/blob/main/evaluation/graph-dependent-findings.md" target="_blank" rel="noreferrer">
                Read the methodology <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </details>
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {items.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="flex gap-4 py-5">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div>
                <h3 className="text-[16px] font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-ink-secondary">{detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
