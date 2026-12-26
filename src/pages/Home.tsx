import { MotionConfig, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, BookOpen, Wrench } from "lucide-react";

import { LogoMark } from "@/components/Brand";
import { HeroGraph } from "@/components/landing/HeroGraph";
import { MacbookReveal } from "@/components/landing/MacbookReveal";
import { MaskLine, Reveal, ease, rise, stagger } from "@/components/landing/Motion";
import { SAMPLES, useSampleCourse } from "@/lib/sample";

const DEMO = {
  webm: "/workspace-demo.webm",
  mp4: "/workspace-demo.mp4",
  poster: "/workspace-preview-16x9.webp",
  label: "Screen recording of the prepared sample explorer: a saved question, its cited evidence and the concept map as TLS and then HTTP are selected.",
};
const GITHUB = "https://github.com/Ninjax26/conceptgraph";
const REPO = `${GITHUB}/blob/main`;

export default function Home(): JSX.Element {
  return (
    <MotionConfig reducedMotion="user">
    <main className="overflow-x-clip">
      <Hero />
      <WorkspaceBand />
      <Collections />
      <EvaluationSummary />
      <footer className="border-t border-line">
        <div className="mx-auto flex w-[min(100%-2.5rem,1200px)] flex-wrap items-center justify-between gap-3 py-6 text-meta text-ink-muted">
          <span className="inline-flex items-center gap-2"><LogoMark className="h-5 w-5" /> ConceptGraph · a source-grounded GraphRAG portfolio project</span>
          <span className="flex flex-wrap gap-4">
            <a className="hover:text-ink" href="/privacy.html">Privacy</a>
            <a className="hover:text-ink" href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
            <a className="hover:text-ink" href={`${REPO}/evaluation/README.md`} target="_blank" rel="noreferrer">Evaluation</a>
            <a className="hover:text-ink" href="https://conceptgraph-api.onrender.com/api/v1/ready" target="_blank" rel="noreferrer">API status</a>
          </span>
        </div>
      </footer>
    </main>
    </MotionConfig>
  );
}

function Hero(): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <section className="relative border-b border-line">
      <div className="mx-auto grid w-[min(100%-2.5rem,1200px)] items-center gap-10 pb-14 pt-12 sm:pb-20 sm:pt-16 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-12 lg:pb-24 lg:pt-20">
        <motion.div variants={stagger(0.09)} initial={reduced ? false : "hidden"} animate="shown" className="min-w-0">
          <motion.p variants={rise} className="eyebrow">GraphRAG for course PDFs</motion.p>
          <h1 className="mt-5 font-serif text-[44px] font-medium leading-[1.02] tracking-[-0.025em] text-ink sm:text-[60px] lg:text-[68px] xl:text-[76px]">
            <MaskLine>Understand the <span className="text-accent">connections.</span></MaskLine>
            <MaskLine>Verify the answers.</MaskLine>
          </h1>
          <motion.p variants={rise} className="mt-6 max-w-[30rem] text-[17px] leading-[1.6] text-ink-secondary sm:text-[18px]">
            ConceptGraph retrieves passages, follows prerequisite links through a concept graph, and answers with citations to the exact PDF page. When the sources don't support an answer, it says so.
          </motion.p>
          <motion.div variants={rise} className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="/sample" data-route className="btn-ink btn-lg group min-h-12 px-6 text-[15px]">
              Explore the prepared sample <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
            <a href="/dashboard" data-route className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-ink-secondary underline-offset-4 hover:text-ink hover:underline">
              Open workspace <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </motion.div>
          <motion.p variants={rise} className="mt-5 max-w-[30rem] text-meta leading-5 text-ink-muted">
            The sample needs no sign-in or AI calls. Live processing runs on free-tier hosting, so the first live request can take about 30 seconds.
          </motion.p>
        </motion.div>
        <motion.div initial={reduced ? false : { opacity: 0, y: 24, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.8, delay: 0.25, ease }} className="min-w-0">
          <HeroGraph />
        </motion.div>
      </div>
    </section>
  );
}

const PIPELINE = [
  { step: "Query", detail: "Scoped to one course's ready documents." },
  { step: "Vector search", detail: "Passages similar to the question, plus exact identifier lookup." },
  { step: "Graph expansion", detail: "One or two prerequisite hops from the concepts the question names." },
  { step: "Evidence gate", detail: "Reranked passages must pass a threshold, or the answer is refused." },
  { step: "Cited answer", detail: "Every claim points to a page you can open." },
];

function WorkspaceBand(): JSX.Element {
  return (
    <div className="lapis-band">
      <section aria-labelledby="pipeline-heading" className="mx-auto w-[min(100%-2.5rem,1200px)] pb-4 pt-20 sm:pt-24">
        <Reveal>
          <motion.p variants={rise} className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A3B3FF]">How an answer is built</motion.p>
          <motion.h2 variants={rise} id="pipeline-heading" className="mt-4 max-w-3xl font-serif text-[34px] font-medium leading-[1.1] tracking-[-0.02em] sm:text-[46px]">
            Retrieve, expand through the graph, check, then cite.
          </motion.h2>
        </Reveal>
        <Reveal as="ol" gap={0.12} className="mt-12 grid gap-y-8 sm:grid-cols-5 sm:gap-x-4">
          {PIPELINE.map(({ step, detail }, index) => (
            <motion.li key={step} variants={rise} className="relative pl-10 sm:pl-0 sm:pt-10">
              <motion.span aria-hidden="true" className="absolute left-0 top-0 grid h-7 w-7 place-items-center rounded-full border border-[#A3B3FF]/60 bg-[#2B3D9B] font-mono text-[11px] font-semibold text-[#F6E3A1] dark:bg-[#10163F]"
                variants={{ hidden: { scale: 0.6 }, shown: { scale: 1, transition: { type: "spring", stiffness: 380, damping: 22 } } }}>{index + 1}</motion.span>
              {index < PIPELINE.length - 1 ? (
                <motion.span aria-hidden="true"
                  className="absolute left-3.5 top-8 h-[calc(100%+0.5rem)] w-px origin-top bg-[#A3B3FF]/45 sm:left-9 sm:top-3.5 sm:h-px sm:w-[calc(100%-1.75rem)] sm:origin-left"
                  variants={{ hidden: { scaleX: 0, scaleY: 0 }, shown: { scaleX: 1, scaleY: 1, transition: { duration: 0.7, ease, delay: 0.15 } } }} />
              ) : null}
              <h3 className="text-[16px] font-semibold">{step}</h3>
              <p className="mt-1 text-[14px] leading-6 text-white/75">{detail}</p>
            </motion.li>
          ))}
        </Reveal>
      </section>
      <MacbookReveal media={DEMO}>
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#A3B3FF]">The workspace</p>
        <h2 className="mt-3 font-serif text-[30px] font-medium leading-[1.12] tracking-[-0.02em] sm:text-[40px]">Question, evidence and graph, side by side.</h2>
        <p className="mx-auto mt-3 max-w-md text-[13px] leading-5 text-white/70">The recording shows the prepared sample, from a saved answer to the TLS prerequisite chain.</p>
      </MacbookReveal>
    </div>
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
    <section aria-labelledby="collections-heading" className="border-b border-line bg-surface">
      <div className="mx-auto w-[min(100%-2.5rem,1200px)] py-16 sm:py-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <motion.div variants={rise}>
            <p className="eyebrow">Prepared collections</p>
            <h2 id="collections-heading" className="mt-3 font-serif text-[32px] font-medium leading-[1.12] tracking-[-0.02em] sm:text-[40px]">Try it without signing in.</h2>
          </motion.div>
          <motion.p variants={rise} className="max-w-sm text-sm leading-6 text-ink-secondary">Saved, editorially written answers over real fixture PDFs. They open instantly and are labelled as prepared, never as live results.</motion.p>
        </Reveal>
        <Reveal as="ul" gap={0.1} className="mt-8 divide-y divide-line border-y border-line">
          {cards.map(({ id, title, blurb, icon: Icon, href, data }) => (
            <motion.li key={id} variants={rise}>
              <a href={href} data-route className="group flex items-center gap-5 py-6 transition-colors duration-150 hover:bg-canvas/60 sm:px-2">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[19px] font-semibold tracking-[-0.01em] text-ink">{title}</span>
                  <span className="mt-0.5 block text-sm leading-6 text-ink-secondary">{blurb}</span>
                </span>
                <span className="hidden font-mono text-[11px] text-ink-muted md:block">{data ? `${data.documents.length} PDFs · ${data.saved_examples.length} saved questions` : ""}</span>
                <ArrowRight className="h-5 w-5 shrink-0 text-ink-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />
              </a>
            </motion.li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

const RESULTS = [
  {
    value: "6 → 18",
    unit: "of 18",
    label: "Graph-dependent prerequisite questions with every required page cited, vector only → two hops.",
    meta: "Authored 22-question fixture · Nov 2026 · retrieval only, reference graph",
    href: `${REPO}/evaluation/graph-context-2026-11-27/README.md`,
  },
  {
    value: "17 / 17",
    unit: "",
    label: "Original benchmark required-source sets, with 5 of 5 unsupported questions refused, in every mode.",
    meta: "Authored computing fixture · Nov 2026 · retrieval only",
    href: `${REPO}/evaluation/ablation-reference-graph-evidence.md`,
  },
  {
    value: "9 → 1",
    unit: "",
    label: "Questions asking for a figure the PDFs never state that still passed the evidence gate, before → after the quantity check.",
    meta: "Frozen + held-out sets, 39 questions · Nov 2026 · rules tuned with held-out visible",
    href: `${REPO}/evaluation/missing-value-2026-11-27/README.md`,
  },
];

function EvaluationSummary(): JSX.Element {
  return (
    <section aria-labelledby="evaluation-heading">
      <div className="mx-auto grid w-[min(100%-2.5rem,1200px)] gap-10 py-16 sm:py-20 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
        <Reveal>
          <motion.p variants={rise} className="eyebrow">Evaluation</motion.p>
          <motion.h2 variants={rise} id="evaluation-heading" className="mt-3 font-serif text-[32px] font-medium leading-[1.12] tracking-[-0.02em] sm:text-[40px]">Small, honest numbers.</motion.h2>
          <motion.p variants={rise} className="mt-3 max-w-sm text-sm leading-6 text-ink-secondary">Offline checks on authored fixtures. Each links to its method, dataset and known misses. Answer accuracy against human review isn't measured yet.</motion.p>
        </Reveal>
        <Reveal as="ul" gap={0.12} className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
          {RESULTS.map(({ value, unit, label, meta, href }) => (
            <motion.li key={label} variants={rise} className="bg-surface">
              <a href={href} target="_blank" rel="noreferrer" className="group flex h-full flex-col p-5 transition-colors duration-200 hover:bg-canvas/60">
                <Figure value={value} unit={unit} />
                <span className="mt-3 flex-1 text-sm leading-6 text-ink-secondary">{label}</span>
                <span className="mt-4 flex items-center gap-1 text-[11.5px] text-ink-muted group-hover:text-accent">{meta} <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" /></span>
              </a>
            </motion.li>
          ))}
        </Reveal>
      </div>
    </section>
  );
}

/** "before → after" figures reveal the before value, draw the arrow, then land the after value. */
function Figure({ value, unit }: { value: string; unit: string }): JSX.Element {
  const [before, after] = value.split(" → ");
  const piece = (delay: number) => ({ hidden: { opacity: 0, y: 10 }, shown: { opacity: 1, y: 0, transition: { duration: 0.5, ease, delay } } });
  return (
    <span className="font-serif text-[34px] font-medium leading-none tracking-[-0.02em] text-ink tabular" aria-label={`${value}${unit ? ` ${unit}` : ""}`}>
      <span aria-hidden="true" className="inline-flex items-baseline">
        {after === undefined ? <motion.span variants={piece(0.1)}>{value}</motion.span> : (
          <>
            <motion.span variants={piece(0.1)} className="text-ink-muted">{before}</motion.span>
            <motion.span variants={{ hidden: { opacity: 0, x: -6 }, shown: { opacity: 1, x: 0, transition: { duration: 0.4, ease, delay: 0.35 } } }} className="mx-2 text-[24px] text-accent">→</motion.span>
            <motion.span variants={piece(0.55)}>{after}</motion.span>
          </>
        )}
        {unit ? <motion.span variants={piece(0.7)} className="ml-1.5 font-sans text-[13px] font-normal text-ink-muted">{unit}</motion.span> : null}
      </span>
    </span>
  );
}
