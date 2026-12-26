import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Network, Radio, RotateCcw } from "lucide-react";

import PdfPreviewModal from "@/components/PdfPreviewModal";
import { ConceptRail } from "@/components/table/ConceptRail";
import { PageReader } from "@/components/table/PageReader";
import { pageKey, Sheet, type SheetMark, type SheetPage } from "@/components/table/Sheet";
import { Threads } from "@/components/table/Threads";
import { Dialog, Spinner } from "@/components/ui/primitives";
import { useMediaQuery } from "@/lib/hooks";
import { SAMPLES, sampleFileUrl, sampleGraph, useSampleCourse, type SampleId } from "@/lib/sample";
import { CLAIMS } from "@/lib/sampleClaims";
import { cn } from "@/lib/utils";

const ConceptGraphCanvas = lazy(() => import("@/components/ConceptGraphCanvas"));
const LiveSampleCourse = lazy(() => import("@/components/PublicSampleCourse"));

const FLY = { type: "spring", stiffness: 170, damping: 24, mass: 0.9 } as const;
const TILT = [-1.4, 0.9, -0.6];
const FIRST_LINE_MS = 950;
const NEXT_LINE_MS = 480;

/**
 * The prepared sample: a table covered in the course's own pages. A question
 * lifts the cited pages off the pile, marks the supporting sentences and ties
 * each line of the answer to them.
 */
export default function SampleExplorer(): JSX.Element {
  const [sampleId, setSampleId] = useState<SampleId>(() =>
    new URLSearchParams(window.location.search).get("course") === "technical" ? "technical" : "computing");
  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0];
  const { course, error, reload } = useSampleCourse(sample.manifest);
  const [selected, setSelected] = useState(0);
  const [replay, setReplay] = useState(0);
  const [lines, setLines] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const [reading, setReading] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ url: string; title: string; excerpt?: string } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [showLive, setShowLive] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const wide = useMediaQuery("(min-width: 1100px)");

  const example = course?.saved_examples[selected];
  const claims = useMemo(() => (example ? CLAIMS[example.question] ?? [{ text: example.answer }] : []), [example]);
  const refusal = Boolean(example?.should_refuse);
  const pages: SheetPage[] = useMemo(() => (course?.documents ?? []).flatMap((doc) => doc.pages.map((page, index) => ({
    file: doc.filename, page: index + 1, title: page.title, text: page.text, scanned: page.extraction_method === "ocr",
  }))), [course]);
  // Cited pages in the order the answer cites them, once each.
  const cited = useMemo(() => {
    const keys = [...new Set((example?.sources ?? []).map(([file, page]) => pageKey(file, page)))];
    return keys.map((key) => pages.find((page) => pageKey(page.file, page.page) === key)).filter((page): page is SheetPage => Boolean(page));
  }, [example, pages]);
  const citedKeys = useMemo(() => new Set(cited.map((page) => pageKey(page.file, page.page))), [cited]);
  const graph = useMemo(() => sampleGraph(course, example), [course, example]);
  const threaded = useMemo(() => claims.flatMap((claim, index) => (claim.quote ? [index] : [])), [claims]);

  // Lines of the answer arrive one at a time, each pulling its thread.
  useEffect(() => {
    setActive(null);
    if (!claims.length) return undefined;
    setSettled(Boolean(reduced));
    if (reduced) { setLines(claims.length); return undefined; }
    setLines(0);
    const timers = claims.map((_claim, index) => window.setTimeout(() => setLines(index + 1), FIRST_LINE_MS + index * NEXT_LINE_MS));
    timers.push(window.setTimeout(() => setSettled(true), FIRST_LINE_MS + claims.length * NEXT_LINE_MS + 700));
    return () => timers.forEach(window.clearTimeout);
  }, [claims, reduced, replay]);

  const choose = useCallback((index: number) => {
    setSelected(index);
    setReading(null);
    setReplay((value) => value + 1);
  }, []);
  const count = course?.saved_examples.length ?? 0;
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      if ((event.target as Element | null)?.closest?.("input, textarea, select, [role=radiogroup]")) return;
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      if (step && count) { event.preventDefault(); choose((selected + step + count) % count); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choose, count, selected]);

  const chooseSample = (id: SampleId) => {
    if (id === sampleId) return;
    setSampleId(id);
    setSelected(0);
    setReading(null);
    const url = new URL(window.location.href);
    if (id === "technical") url.searchParams.set("course", id); else url.searchParams.delete("course");
    window.history.replaceState(window.history.state, "", url);
  };

  const marksFor = (page: SheetPage): SheetMark[] => claims.flatMap((claim, index) =>
    (claim.quote && claim.file === page.file && claim.page === page.page ? [{ id: index, quote: claim.quote, on: index < lines, lit: active === index }] : []));
  const openPdf = (page: SheetPage) => {
    const quote = claims.find((claim) => claim.quote && claim.file === page.file && claim.page === page.page)?.quote;
    setReading(null);
    setPreview({ url: sampleFileUrl(page.file, page.page), title: `${page.file} · page ${page.page}`, excerpt: quote });
  };
  const readClaim = (index: number) => {
    const claim = claims[index];
    const at = pages.findIndex((page) => page.file === claim.file && page.page === claim.page);
    if (at >= 0) setReading(at);
  };
  // While the answer arrives, the newest thread is on top; afterwards, the one being read.
  const onTop = active ?? (!settled && lines > 0 && claims[lines - 1]?.quote ? lines - 1 : null);
  const activeKey = active !== null && claims[active]?.file ? pageKey(claims[active].file!, claims[active].page!) : null;
  // On phones the cited pages are a strip; bring the page in focus into view.
  useEffect(() => {
    if (wide || !activeKey) return;
    const sheet = stage.current?.querySelector<HTMLElement>(`[data-sheet="${activeKey}"]`);
    const strip = sheet?.parentElement;
    if (sheet && strip) strip.scrollTo({ left: sheet.offsetLeft - (strip.clientWidth - sheet.clientWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  }, [activeKey, reduced, wide]);

  return (
    <main className="table-stage lapis-band">
      <div className="table-top">
        <div role="group" aria-label="Sample course" className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          {SAMPLES.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === sampleId} onClick={() => chooseSample(item.id)} className="table-course">{item.title}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <button type="button" className="table-tool" onClick={() => setShowLive(true)}><Radio className="h-4 w-4" aria-hidden="true" /> Live course</button>
          <button type="button" className="table-tool" onClick={() => setMapOpen(true)} disabled={!graph.nodes.length} title={graph.nodes.length ? undefined : "A refusal draws no map"}><Network className="h-4 w-4" aria-hidden="true" /> Concept map</button>
          <a href="/dashboard" data-route className="table-cta">Use your own PDFs <ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        </div>
      </div>

      {!course ? (
        <div className="grid flex-1 place-items-center text-sm">
          {error ? <p role="alert">The saved sample could not load. <button type="button" className="underline" onClick={reload}>Try again</button></p> : <Spinner label="Laying out the pages…" />}
        </div>
      ) : (
        <LayoutGroup id={sampleId}>
          <div ref={stage} className="table-body">
            {wide ? <Threads stage={stage} ids={threaded} shown={lines} active={active} broken={refusal} signal={`${sampleId}:${selected}:${replay}`} /> : null}
            {wide ? <Threads stage={stage} ids={onTop === null ? [] : [onTop]} shown={claims.length} active={onTop} broken={refusal} signal={`${onTop}:${replay}`} over /> : null}

            <section className="table-answer" aria-labelledby="sample-question">
              <motion.h1 key={`q${sampleId}${selected}`} id="sample-question" initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className={cn("table-question", (example?.question.length ?? 0) > 70 && "table-question-long")}>
                {example?.question}
              </motion.h1>
              <div className="table-lines" onMouseLeave={() => setActive(null)}>
                {claims.map((claim, index) => claim.quote ? (
                  <button key={claim.text} type="button"
                    className={cn("claim", index < lines && "claim-on", active === index && "claim-lit", active !== null && active !== index && "claim-rest")}
                    onMouseEnter={() => setActive(index)} onFocus={() => setActive(index)} onBlur={() => setActive(null)}
                    onClick={() => { if (wide) readClaim(index); else setActive(index); }}
                    aria-label={`${claim.text} Supported by ${claim.file}, page ${claim.page}.`}>
                    <span>{claim.text}</span>
                    <i data-claim-end={index} aria-hidden="true" />
                  </button>
                ) : <p key={claim.text} className={cn("claim claim-plain", index < lines && "claim-on", active !== null && "claim-rest", refusal && index === 0 && "claim-refusal")}>{claim.text}</p>)}
              </div>
              <div className="table-note">
                <button type="button" className="table-tool -ml-2.5" onClick={() => setReplay((value) => value + 1)}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Replay</button>
                <span>{refusal ? "A saved refusal" : "A saved answer, written by an editor"}. No AI runs here.</span>
              </div>
            </section>

            <section className="table-pages" aria-label="Course pages">
              <div className="pile">
                {(course.documents).map((doc) => (
                  <div key={doc.filename} className="pile-doc">
                    <p className="pile-name">{doc.filename}</p>
                    <div className="pile-row">
                      {pages.map((page, index) => page.file !== doc.filename ? null : (
                        <button key={page.page} type="button" className="pile-slot" onClick={() => setReading(index)} aria-label={`Read ${page.file}, page ${page.page}: ${page.title}`}>
                          {citedKeys.has(pageKey(page.file, page.page)) ? null : (
                            <motion.span layoutId={reduced || !wide ? undefined : pageKey(page.file, page.page)} transition={FLY} className="block h-full"><Sheet page={page} mini /></motion.span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className={cn("spread", `spread-${cited.length}`)}>
                {cited.map((page, index) => {
                  const key = pageKey(page.file, page.page);
                  const front = activeKey === key;
                  return (
                    <motion.button key={key} data-sheet={key} type="button" layoutId={reduced || !wide ? undefined : key}
                      onClick={() => setReading(pages.indexOf(page))}
                      animate={{ rotate: front ? 0 : TILT[index % TILT.length], scale: front ? 1.035 : 1, opacity: activeKey && !front ? 0.8 : 1 }}
                      transition={{ ...FLY, delay: replay || reduced ? 0 : 0.35 + index * 0.08, rotate: FLY, scale: FLY, opacity: { duration: 0.2 } }}
                      style={{ zIndex: front ? 3 : 1 }} className="spread-sheet" aria-label={`Read ${page.file}, page ${page.page}: ${page.title}`}>
                      <Sheet page={page} marks={marksFor(page)} />
                    </motion.button>
                  );
                })}
                {refusal ? <motion.p key={`stamp${replay}`} aria-hidden="true" className="stamp" initial={reduced ? false : { opacity: 0, scale: 1.7, rotate: -18 }} animate={lines >= claims.length ? { opacity: 1, scale: 1, rotate: -9 } : undefined} transition={{ type: "spring", stiffness: 420, damping: 24 }}>Not stated</motion.p> : null}
              </div>
              <ConceptRail nodes={graph.nodes} edges={graph.edges} litKeys={new Set(activeKey ? [activeKey] : [])} onOpen={() => setMapOpen(true)} />
            </section>
          </div>

          <nav aria-label="Saved questions" className="chapters">
            {course.saved_examples.map((item, index) => (
              <button key={item.question} type="button" aria-current={index === selected ? "true" : undefined} onClick={() => choose(index)} className="chapter">
                <span className="chapter-bar" aria-hidden="true">{index === selected ? <i key={replay} style={{ animationDuration: `${FIRST_LINE_MS + claims.length * NEXT_LINE_MS}ms` }} /> : null}</span>
                <span className="chapter-text">{item.question}</span>
                {item.should_refuse ? <span className="chapter-tag">Refused, and why</span> : null}
              </button>
            ))}
          </nav>
        </LayoutGroup>
      )}

      {reading !== null && pages[reading] ? (
        <PageReader pages={pages} at={reading} marks={marksFor(pages[reading]).map((mark) => ({ ...mark, on: true, lit: false }))} onTurn={setReading} onClose={() => setReading(null)} onOpenPdf={openPdf} />
      ) : null}
      <PdfPreviewModal isOpen={preview !== null} onClose={() => setPreview(null)} previewUrl={preview?.url ?? ""} title={preview?.title ?? "Source PDF"} excerpt={preview?.excerpt} />
      <Dialog open={mapOpen && preview === null} onClose={() => setMapOpen(false)} size="xl" icon={Network} title="Concept map" description="Drawn by an editor for this question, in the direction the course states.">
        <div className="h-[62dvh] min-h-[360px]">
          <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label="Loading concept map…" /></div>}>
            <ConceptGraphCanvas layoutMode="breadthfirst" nodes={graph.nodes} edges={graph.edges} caption="prepared illustration"
              onOpenSource={(node) => { const page = pages.find((item) => item.file === node.documentName && item.page === node.pageNumber); if (page) openPdf(page); }} />
          </Suspense>
        </div>
      </Dialog>
      {showLive ? <Suspense fallback={null}><LiveSampleCourse open={showLive} onClose={() => setShowLive(false)} /></Suspense> : null}
    </main>
  );
}
