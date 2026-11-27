import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, ChevronRight, Download, FileText, LockKeyhole, MessageSquareText, Network, Radio, ShieldAlert, Wrench } from "lucide-react";

import { AnswerBody, CitationRow, SourceList } from "@/components/evidence";
import PdfPreviewModal from "@/components/PdfPreviewModal";
import { Segmented, Spinner, Tabs } from "@/components/ui/primitives";
import { useMediaQuery } from "@/lib/hooks";
import { SAMPLES, sampleFileUrl, sampleGraph, sampleSources, useSampleCourse, type SampleId } from "@/lib/sample";
import { cn } from "@/lib/utils";

const ConceptGraphCanvas = lazy(() => import("@/components/ConceptGraphCanvas"));
const LiveSampleCourse = lazy(() => import("@/components/PublicSampleCourse"));

export default function SampleExplorer(): JSX.Element {
  const [sampleId, setSampleId] = useState<SampleId>(() =>
    new URLSearchParams(window.location.search).get("course") === "technical" ? "technical" : "computing");
  const sample = SAMPLES.find((item) => item.id === sampleId) ?? SAMPLES[0];
  const { course, error, reload } = useSampleCourse(sample.manifest);
  const [selected, setSelected] = useState(0);
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ url: string; title: string; excerpt?: string } | null>(null);
  const [mobileTab, setMobileTab] = useState<"answer" | "map">("answer");
  const [showLive, setShowLive] = useState(false);
  const wide = useMediaQuery("(min-width: 1280px)");
  const small = !useMediaQuery("(min-width: 640px)");

  const example = course?.saved_examples[selected];
  const sources = useMemo(
    () => sampleSources(course, example, (filename, page) => {
      const passage = sampleSources(course, example).find((item) => item.documentName === filename && item.pageNumber === page)?.passage;
      setPreview({ url: sampleFileUrl(filename, page), title: `${filename} · page ${page}`, excerpt: passage });
    }),
    [course, example],
  );
  function openCitation(index: number): void {
    setActiveCitation(index);
    sources.find((source) => source.index === index)?.onView?.();
  }

  const graph = useMemo(() => sampleGraph(course, example), [course, example]);

  useEffect(() => { setActiveCitation(null); }, [selected, sampleId]);

  const chooseSample = (id: SampleId) => {
    if (id === sampleId) return;
    setSampleId(id);
    setSelected(0);
    setPreview(null);
    const url = new URL(window.location.href);
    if (id === "technical") url.searchParams.set("course", id); else url.searchParams.delete("course");
    window.history.replaceState(window.history.state, "", url);
  };

  const questionRail = (
    <nav aria-label="Saved questions" className="space-y-1">
      {course?.saved_examples.map((item, index) => (
        <button
          key={item.question}
          type="button"
          aria-current={index === selected ? "true" : undefined}
          onClick={() => { setSelected(index); setMobileTab("answer"); }}
          className={cn(
            "group flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left text-[13.5px] leading-5 transition-colors duration-100",
            index === selected ? "bg-accent-soft text-ink" : "text-ink-secondary hover:bg-surface-hover hover:text-ink",
          )}
        >
          {item.should_refuse
            ? <ShieldAlert className={cn("mt-0.5 h-4 w-4 shrink-0", index === selected ? "text-accent" : "text-ink-muted")} aria-hidden="true" />
            : <MessageSquareText className={cn("mt-0.5 h-4 w-4 shrink-0", index === selected ? "text-accent" : "text-ink-muted")} aria-hidden="true" />}
          <span className="min-w-0 flex-1">
            {item.question}
            {item.should_refuse ? <span className="mt-1 block text-[11px] font-medium text-ink-muted">Refusal example</span> : null}
          </span>
        </button>
      )) ?? Array.from({ length: 3 }, (_, index) => <div key={index} className="skeleton mx-2 my-2 h-9" />)}
    </nav>
  );

  const documents = course ? (
    <div>
      <p className="eyebrow px-2.5">Source PDFs</p>
      <ul className="mt-2 space-y-0.5">
        {course.documents.map((doc) => (
          <li key={doc.filename}>
            <a href={sampleFileUrl(doc.filename)} download className="group flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13px] text-ink-secondary hover:bg-surface-hover hover:text-ink">
              <FileText className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{doc.filename}</span>
              <span className="shrink-0 font-mono text-[11px] text-ink-muted">{doc.pages.length}p</span>
              <Download className="h-3.5 w-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 px-2.5 text-[11.5px] leading-5 text-ink-muted">Public fixtures. Uploading them in the reviewer workspace uses the shared live quota.</p>
    </div>
  ) : null;

  const answerPane = (
    <AnimatePresence mode="wait" initial={false}>
      {example ? (
        <motion.article
          key={`${sampleId}-${selected}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto w-full max-w-[44rem] px-5 py-7 sm:px-8"
          aria-labelledby="sample-question"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-neutral"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Prepared sample</span>
            <span className="text-meta text-ink-muted">{example.should_refuse ? "Saved refusal example" : "Saved editorial answer"} · not a live result</span>
          </div>
          <h1 id="sample-question" className="mt-4 text-[26px] font-semibold leading-[1.2] tracking-[-0.02em] sm:text-[28px]">{example.question}</h1>
          {example.should_refuse ? (
            <div className="mt-5 rounded-lg border border-warning/30 bg-warning-soft/60 p-4">
              <p className="flex items-center gap-2 text-[15px] font-semibold text-warning"><ShieldAlert className="h-4 w-4" aria-hidden="true" /> Not enough evidence</p>
              <div className="mt-2 text-[15px] leading-7 text-ink"><AnswerBody answer={example.answer} sources={sources} /></div>
              <p className="mt-2 text-meta text-ink-muted">The passages below were checked. They show why the requested fact can't be established; they are not an answer.</p>
            </div>
          ) : (
            <div className="mt-5">
              <AnswerBody answer={example.answer} sources={sources} activeIndex={activeCitation} onCitation={openCitation} />
              <CitationRow sources={sources} activeIndex={activeCitation} onCitation={openCitation} label="Cited sources" />
            </div>
          )}
          <section className="mt-8" aria-labelledby="sample-evidence">
            <h2 id="sample-evidence" className="flex items-center gap-2 text-[15px] font-semibold">
              {example.should_refuse ? "Passages checked" : "Evidence"}
              <span className="tabular rounded bg-surface-muted px-1.5 text-[12px] text-ink-muted">{sources.length}</span>
            </h2>
            <div className="mt-3">
              <SourceList sources={sources} activeIndex={activeCitation} onFocus={setActiveCitation} idPrefix="sample" />
            </div>
          </section>
        </motion.article>
      ) : (
        <div className="grid h-full min-h-60 place-items-center text-sm text-ink-muted">
          {error ? (
            <p role="alert">The saved sample could not load. <button type="button" className="text-accent underline" onClick={reload}>Try again</button></p>
          ) : <Spinner label="Loading saved examples…" />}
        </div>
      )}
    </AnimatePresence>
  );

  const mapPane = example?.should_refuse ? (
    <div className="grid h-full place-items-center p-8 text-center">
      <div className="max-w-xs">
        <Network className="mx-auto h-6 w-6 text-ink-muted" aria-hidden="true" />
        <p className="mt-3 text-[15px] font-semibold">No graph for a refusal</p>
        <p className="mt-1 text-sm leading-6 text-ink-secondary">The cited pages don't establish the requested fact, so no concept path is drawn.</p>
      </div>
    </div>
  ) : (
    <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label="Loading concept map…" /></div>}>
      <ConceptGraphCanvas
        key={`${sampleId}:${selected}`}
        layoutMode="breadthfirst"
        nodes={graph.nodes}
        edges={graph.edges}
        caption="prepared illustration"
        className="rounded-none border-0"
        onOpenSource={(node) => {
          if (!node.documentName || !node.pageNumber) return;
          const passage = sources.find((item) => item.documentName === node.documentName && item.pageNumber === node.pageNumber)?.passage;
          setPreview({ url: sampleFileUrl(node.documentName, node.pageNumber), title: `${node.documentName} · page ${node.pageNumber}`, excerpt: passage });
        }}
      />
    </Suspense>
  );

  return (
    <main className={cn("flex flex-col", wide ? "h-[calc(100dvh-56px)] min-h-[680px]" : "min-h-[calc(100dvh-56px)]")}>
      <PdfPreviewModal isOpen={preview !== null} onClose={() => setPreview(null)} previewUrl={preview?.url ?? ""} title={preview?.title ?? "Source PDF"} excerpt={preview?.excerpt} />

      {/* Course bar */}
      <div className="border-b border-line bg-surface">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-5">
          <Segmented
            label="Sample course"
            value={sampleId}
            onChange={chooseSample}
            options={[
              { value: "computing", label: small ? "Computing" : "Computing Foundations", icon: BookOpen },
              { value: "technical", label: small ? "Equipment" : "Equipment Documentation", icon: Wrench },
            ]}
          />
          <p className="min-w-0 flex-1 text-meta text-ink-muted">
            {sampleId === "technical"
              ? "A fictional pump specification, maintenance guide and scanned inspection record. All values are illustrative."
              : "Web protocols, access control and reliable software, in three short lessons."}
          </p>
          <a href="/dashboard" data-route className="btn-ghost btn-sm text-accent hover:text-accent">
            <LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> Ask your own questions
          </a>
        </div>
      </div>

      {wide ? (
        <div className="grid min-h-0 flex-1 grid-cols-[264px_minmax(440px,1.15fr)_minmax(340px,0.85fr)]">
          <aside className="scroll-pane space-y-6 border-r border-line px-2.5 py-4" aria-label="Sample navigation">
            <div>
              <p className="eyebrow px-2.5">Saved questions</p>
              <div className="mt-2">{questionRail}</div>
            </div>
            {documents}
            <button type="button" onClick={() => setShowLive(true)} className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] text-ink-secondary hover:bg-surface-hover hover:text-ink">
              <Radio className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <span className="flex-1">Live uploaded course</span>
              <ChevronRight className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </button>
          </aside>
          <section className="scroll-pane bg-canvas" aria-label="Answer and evidence">{answerPane}</section>
          <section className="flex min-h-0 flex-col border-l border-line bg-surface" aria-label="Concept map">
            <div className="flex items-center gap-2 border-b border-line px-4 py-3">
              <Network className="h-4 w-4 text-ink-muted" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold">Concept map</h2>
              <span className="ml-auto text-meta text-ink-muted">Select a concept to trace it</span>
            </div>
            <div className="min-h-0 flex-1">{mapPane}</div>
          </section>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="border-b border-line bg-surface px-3 py-3">
            <p className="eyebrow px-2.5">Saved questions</p>
            <div className="mt-2">{questionRail}</div>
          </div>
          <div className="sticky top-14 z-20 border-b border-line bg-canvas/95 px-3 pt-1.5 backdrop-blur">
            <Tabs
              label="Sample view"
              idPrefix="sample"
              value={mobileTab}
              onChange={setMobileTab}
              items={[{ value: "answer", label: "Answer", icon: MessageSquareText, count: sources.length }, { value: "map", label: "Concept map", icon: Network }]}
              className="pb-1.5"
            />
          </div>
          <div id={`sample-panel-${mobileTab}`} role="tabpanel" aria-labelledby={`sample-tab-${mobileTab}`} className="flex-1">
            {mobileTab === "answer" ? answerPane : <div className="h-[min(78dvh,640px)] p-3"><div className="h-full overflow-hidden rounded-lg border border-line">{mapPane}</div></div>}
          </div>
          <div className="border-t border-line px-3 py-5">
            {documents}
            <button type="button" onClick={() => setShowLive(true)} className="btn-ghost btn-sm mt-3"><Radio className="h-4 w-4" aria-hidden="true" /> Live uploaded course</button>
          </div>
        </div>
      )}

      {showLive ? (
        <Suspense fallback={null}>
          <LiveSampleCourse open={showLive} onClose={() => setShowLive(false)} />
        </Suspense>
      ) : null}
    </main>
  );
}
