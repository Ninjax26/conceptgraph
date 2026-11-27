import { useMemo, useState, type KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, BookOpen, FileText } from "lucide-react";

import { CitationMarker } from "@/components/citation-marker";
import { sampleFileUrl, sampleSources, useSampleCourse, type SampleCourse } from "@/lib/sample";
import { cn } from "@/lib/utils";

/*
 * Hero preview built from the real prepared sample (public/sample/course.json):
 * every concept page of the three fixture PDFs, clustered by document. The only
 * relationships drawn are the prerequisite chains the lessons state in their
 * own text (first three lessons of each PDF), the same authored reference graph
 * used by the evaluation. Nothing here is a live retrieval result.
 */

type Node = { id: string; label: string; doc: number; page: number; x: number; y: number };

const VIEW = { w: 640, h: 396 };
// Cluster placement per document; the questioned document is largest.
const CLUSTERS = [
  { cx: 205, cy: 215, scale: 1 },
  { cx: 505, cy: 108, scale: 0.74 },
  { cx: 505, cy: 292, scale: 0.74 },
];
// Lesson positions inside a cluster: the authored chain runs left to right.
const OFFSETS = [[-118, 0], [0, 0], [118, 0], [-62, -78], [62, -78], [0, 82]];
const ROLE: Record<string, "anchor" | "one" | "two"> = { "0:3": "anchor", "0:2": "one", "0:1": "two" };

// Split a label into at most two lines so neighbouring labels never collide.
function wrapLabel(label: string, max: number): string[] {
  if (label.length <= max) return [label];
  const words = label.split(" ");
  let best = [label];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const width = Math.max(...lines.map((line) => line.length));
    if (width < bestWidth) { best = lines; bestWidth = width; }
  }
  return best;
}

function buildNodes(course: SampleCourse | null): Node[] {
  if (!course) return [];
  return course.documents.flatMap((doc, d) => doc.pages.slice(0, 6).map((page, i) => {
    const c = CLUSTERS[d] ?? CLUSTERS[0];
    const [ox, oy] = OFFSETS[i];
    return { id: `${d}:${i + 1}`, label: page.title, doc: d, page: i + 1, x: c.cx + ox * c.scale, y: c.cy + oy * c.scale };
  }));
}

export function HeroGraph(): JSX.Element {
  const { course, error } = useSampleCourse("course.json");
  const example = course?.saved_examples[0];
  const sources = useMemo(() => sampleSources(course, example), [course, example]);
  const nodes = useMemo(() => buildNodes(course), [course]);
  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const [selected, setSelected] = useState("0:2");
  const node = byId.get(selected);
  const page = node ? course?.documents[node.doc]?.pages[node.page - 1] : undefined;
  const filename = node ? course?.documents[node.doc]?.filename ?? "" : "";
  const citation = sources.find((source) => source.documentName === filename && source.pageNumber === node?.page);
  const pathIds = ["0:1", "0:2", "0:3"];

  const choose = (id: string) => setSelected(id);
  const onKey = (event: KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(id); }
  };

  return (
    <figure className="hero-frame overflow-hidden rounded-2xl border border-line bg-surface shadow-overlay" aria-label="Prepared sample: a cited answer and its concept graph">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5">
        <span className="badge-neutral"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Prepared sample</span>
        <span className="font-mono text-[11px] text-ink-muted">Computing Foundations · 3 PDFs · 18 concepts</span>
        <span className="ml-auto hidden items-center gap-3 text-[11px] text-ink-muted sm:flex" aria-label="Legend">
          <Legend kind="anchor" label="Matches question" /><Legend kind="one" label="1 hop" /><Legend kind="two" label="2 hops" />
        </span>
      </div>

      {error ? (
        <p className="p-6 text-sm text-ink-secondary">The prepared preview could not load. <a href="/sample" data-route className="text-accent underline">Open the sample</a> instead.</p>
      ) : !example ? (
        <div className="space-y-3 p-5" aria-busy="true" aria-label="Loading prepared sample">
          <div className="skeleton h-5 w-2/3" /><div className="skeleton h-3 w-full" /><div className="skeleton h-48 w-full" />
        </div>
      ) : (
        <>
          <div className="px-5 pb-3 pt-4 sm:px-6">
            <p className="text-[17px] font-semibold tracking-[-0.01em] text-ink sm:text-[18px]">{example.question}</p>
            <p className="mt-2 text-[14px] leading-[1.65] text-ink-secondary">
              {example.answer.split(". ").slice(0, 2).join(". ").replace(/\.?$/, ".")}
              {sources.map((source) => (
                <CitationMarker key={source.index} source={source} active={citation?.index === source.index}
                  onSelect={(index) => choose(`0:${sources[index - 1]?.pageNumber ?? 1}`)} />
              ))}
            </p>
          </div>

          <div className="graph-field relative border-y border-line">
            <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} className="block h-auto w-full" role="group" aria-label="Concept graph. Select a concept to read its source page.">
              <defs>
                <marker id="hg-arrow" viewBox="0 0 8 8" refX="7.2" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" className="fill-edge" /></marker>
                <marker id="hg-arrow-on" viewBox="0 0 8 8" refX="7.2" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 8 4 0 8z" className="fill-accent" /></marker>
              </defs>
              {/* Document clusters */}
              {course?.documents.map((doc, d) => {
                const c = CLUSTERS[d];
                const w = 300 * c.scale, h = 220 * c.scale;
                return (
                  <g key={doc.filename} aria-hidden="true">
                    <rect x={c.cx - w / 2} y={c.cy - h / 2 - 6} width={w} height={h + 12} rx={14} className={cn("fill-none stroke-line", d === 0 ? "stroke-[1.5]" : "")} strokeDasharray="4 5" />
                    <text x={c.cx - w / 2 + 10} y={c.cy - h / 2 + 10} className="fill-ink-muted font-mono" fontSize={d === 0 ? 10.5 : 9}>{doc.filename}</text>
                  </g>
                );
              })}
              {/* Query → anchor */}
              {byId.get("0:3") ? (
                <g aria-hidden="true">
                  <path d={`M 300 62 C 330 90, ${byId.get("0:3")!.x - 6} 150, ${byId.get("0:3")!.x} ${byId.get("0:3")!.y - 17}`} className="hg-fade fill-none stroke-accent" strokeWidth={1.6} strokeDasharray="4 4" style={{ animationDelay: "0.2s" }} />
                  <rect x={236} y={44} width={128} height={24} rx={12} className="fill-accent" />
                  <text x={300} y={60} textAnchor="middle" className="fill-accent-foreground" fontSize={11} fontWeight={600}>Question</text>
                </g>
              ) : null}
              {/* Relationships: authored prerequisite chains only */}
              {[0, 1, 2].flatMap((d) => [[1, 2], [2, 3]].map(([a, b]) => {
                const from = byId.get(`${d}:${a}`), to = byId.get(`${d}:${b}`);
                if (!from || !to) return null;
                const active = d === 0;
                const r = d === 0 ? 17 : 13;
                return (
                  <line key={`${d}-${a}-${b}`} x1={from.x + r} y1={from.y} x2={to.x - r - 3} y2={to.y}
                    className={cn(active ? "hg-trace stroke-accent" : "stroke-edge")} strokeWidth={active ? 2 : 1.4}
                    markerEnd={`url(#${active ? "hg-arrow-on" : "hg-arrow"})`}
                    style={active ? { animationDelay: a === 2 ? "0.7s" : "1.1s" } : undefined} aria-hidden="true" />
                );
              }))}
              {byId.get("0:2") ? <text x={(byId.get("0:1")!.x + byId.get("0:2")!.x) / 2} y={byId.get("0:2")!.y - 9} textAnchor="middle" className="fill-ink-muted" fontSize={9.5} aria-hidden="true">Prerequisite of</text> : null}
              {byId.get("0:3") ? <text x={(byId.get("0:2")!.x + byId.get("0:3")!.x) / 2} y={byId.get("0:3")!.y - 9} textAnchor="middle" className="fill-ink-muted" fontSize={9.5} aria-hidden="true">Prerequisite of</text> : null}
              {/* Concepts */}
              {nodes.map((n) => {
                const role = ROLE[n.id];
                const isSelected = n.id === selected;
                const onPath = pathIds.includes(n.id);
                const r = n.doc === 0 ? 15 : 11;
                return (
                  <g
                    key={n.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${n.label}, ${course?.documents[n.doc]?.filename}, page ${n.page}${role ? `, ${role === "anchor" ? "matches the question" : role === "one" ? "direct prerequisite" : "foundational prerequisite"}` : ""}`}
                    onClick={() => choose(n.id)}
                    onKeyDown={(event) => onKey(event, n.id)}
                    className={cn("hg-node cursor-pointer outline-none", !onPath && !isSelected && "opacity-60 hover:opacity-100")}
                  >
                    <circle cx={n.x} cy={n.y} r={r + 9} className={cn("fill-accent transition-opacity duration-200", isSelected ? "opacity-15" : "opacity-0")} />
                    <circle cx={n.x} cy={n.y} r={r + 5} className="hg-focus fill-none stroke-focus opacity-0" strokeWidth={2} />
                    <circle
                      cx={n.x} cy={n.y} r={isSelected ? r + 2 : r}
                      className={cn(
                        "transition-[r,fill,stroke] duration-200",
                        role === "anchor" ? "fill-accent stroke-accent" : role === "one" ? "fill-accent-soft stroke-accent" : role === "two" ? "fill-surface stroke-accent" : "fill-surface stroke-ink-secondary",
                        isSelected && "stroke-accent",
                      )}
                      strokeWidth={role === "one" || isSelected ? 2.6 : 2}
                      strokeDasharray={role === "two" ? "4 3" : undefined}
                    />
                    <text x={n.x} y={n.y + r + 15} textAnchor="middle" fontSize={n.doc === 0 ? 12 : 10}
                      className={cn("select-none", isSelected ? "fill-ink font-semibold" : "fill-ink-secondary")}>
                      {wrapLabel(n.label, n.doc === 0 ? 16 : 11).map((line, index) => (
                        <tspan key={line} x={n.x} dy={index === 0 ? 0 : n.doc === 0 ? 14 : 11.5}>{line}</tspan>
                      ))}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="flex gap-2 px-4 pb-3 sm:hidden" role="group" aria-label="Concept path">
              {pathIds.map((id) => (
                <button key={id} type="button" aria-pressed={selected === id} onClick={() => choose(id)}
                  className={cn("min-h-11 flex-1 rounded-lg border text-sm font-medium transition-colors",
                    selected === id ? "border-accent bg-accent text-accent-foreground" : "border-line bg-surface text-ink")}>
                  {byId.get(id)?.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[8.5rem] px-5 py-3.5 sm:px-6" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              {node && page ? (
                <motion.div key={selected} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -3 }} transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}>
                  <p className="flex items-center gap-2 text-meta text-ink-muted">
                    {citation ? <span className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-accent px-1 font-mono text-[11px] font-semibold text-accent-foreground">{citation.index}</span>
                      : <FileText className="h-3.5 w-3.5" aria-hidden="true" />}
                    <span className="truncate font-medium text-ink-secondary">{filename}</span>
                    <span className="font-mono">p. {node.page}</span>
                    <span className="hidden truncate sm:inline">· {page.title}</span>
                    <a href={sampleFileUrl(filename, node.page)} target="_blank" rel="noreferrer"
                      className="ml-auto inline-flex min-h-8 shrink-0 items-center gap-1 font-medium text-accent hover:underline"
                      aria-label={`Open ${filename}, page ${node.page}, in a new tab`}>Open page <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></a>
                  </p>
                  <p className="mt-1.5 line-clamp-3 text-[14px] leading-6 text-ink">
                    {citation ? <span className="evidence-mark">{page.text}</span> : page.text}
                  </p>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </>
      )}
    </figure>
  );
}

function Legend({ kind, label }: { kind: "anchor" | "one" | "two"; label: string }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={cn("h-2.5 w-2.5 rounded-full border-2",
        kind === "anchor" && "border-accent bg-accent", kind === "one" && "border-accent bg-accent-soft", kind === "two" && "border-dashed border-accent bg-surface")} />
      {label}
    </span>
  );
}
