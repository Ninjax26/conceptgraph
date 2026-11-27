import { useEffect, useState } from "react";

import type { GraphCanvasEdge, GraphCanvasNode } from "@/components/ConceptGraphCanvas";
import type { EvidenceSource } from "@/components/citation-marker";

/** Prepared, editorially authored sample data served from /public/sample. */
export const SAMPLES = [
  { id: "computing", title: "Computing Foundations", manifest: "course.json", blurb: "Trace web protocols, access control and reliable retries." },
  { id: "technical", title: "Equipment Documentation", manifest: "course-technical.json", blurb: "Compare a fictional pump specification with a scanned inspection record." },
] as const;
export type SampleId = typeof SAMPLES[number]["id"];

export type SourceReference = [string, number, number?];

export interface SampleExample {
  question: string;
  answer: string;
  sources: SourceReference[];
  concepts: string[];
  should_refuse?: boolean;
  nodes?: { id: string; label: string; description: string; source: SourceReference }[];
  relationships?: { source: string; target: string; type: string }[];
}

export interface SampleCourse {
  name?: string;
  title?: string;
  description?: string;
  provenance?: string;
  saved_examples: SampleExample[];
  documents: { filename: string; revision?: string; pages: { title: string; text: string; extraction_method?: string }[] }[];
}

type LoadState = { course: SampleCourse | null; error: boolean; reload: () => void };

export function useSampleCourse(manifest: string): LoadState {
  const [course, setCourse] = useState<SampleCourse | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setCourse(null);
    setError(false);
    fetch(`/sample/${manifest}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Sample unavailable");
        return response.json() as Promise<SampleCourse>;
      })
      .then((result) => { if (!controller.signal.aborted) setCourse(result); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [manifest, attempt]);
  return { course, error, reload: () => setAttempt((value) => value + 1) };
}

export function samplePage(course: SampleCourse | null, filename: string, page: number) {
  return course?.documents.find((doc) => doc.filename === filename)?.pages[page - 1];
}

export function samplePassage(course: SampleCourse | null, [filename, page, paragraph]: SourceReference): string {
  const text = samplePage(course, filename, page)?.text ?? "";
  return paragraph ? text.split(/\n\s*\n/)[paragraph - 1] ?? text : text;
}

export function sampleSources(
  course: SampleCourse | null,
  example: SampleExample | undefined,
  onView?: (filename: string, page: number) => void,
): EvidenceSource[] {
  if (!example) return [];
  return example.sources.map((reference, position) => {
    const [filename, page, paragraph] = reference;
    const pageData = samplePage(course, filename, page);
    return {
      index: position + 1,
      documentName: filename,
      pageNumber: page,
      section: [pageData?.title, paragraph ? `¶ ${paragraph}` : null].filter(Boolean).join(" · ") || null,
      passage: samplePassage(course, reference),
      note: pageData?.extraction_method === "ocr"
        ? "Image-only page. The passage is the authored reference text; OCR is verified separately."
        : undefined,
      onView: onView ? () => onView(filename, page) : undefined,
    };
  });
}

/** Prepared illustration graph for a saved example (never a live retrieval result). */
export function sampleGraph(course: SampleCourse | null, example: SampleExample | undefined): { nodes: GraphCanvasNode[]; edges: GraphCanvasEdge[] } {
  if (!example || example.should_refuse) return { nodes: [], edges: [] };
  const authored = example.nodes ?? example.concepts.flatMap((name, index) => {
    const source = example.sources[index];
    return source ? [{ id: name, label: name, description: samplePage(course, source[0], source[1])?.text.split(". ")[0] + "." , source }] : [];
  });
  const nodes: GraphCanvasNode[] = authored.map((node) => ({
    id: node.id,
    label: node.label,
    description: node.description,
    documentName: node.source[0],
    pageNumber: node.source[1],
    uploadId: node.id,
    sectionHeading: samplePage(course, node.source[0], node.source[1])?.title,
  }));
  const relationships = example.relationships ?? example.concepts.slice(1).map((name, index) => ({
    source: example.concepts[index], target: name, type: "PREREQUISITE_OF",
  }));
  const edges: GraphCanvasEdge[] = relationships.map((edge, index) => ({
    id: `${edge.source}-${edge.target}-${index}`, source: edge.source, target: edge.target, relationType: edge.type,
  }));
  return { nodes, edges };
}

export function sampleFileUrl(filename: string, page?: number): string {
  return `/sample/${encodeURIComponent(filename)}${page ? `#page=${page}` : ""}`;
}
