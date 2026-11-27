import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { CloudOff, Radio } from "lucide-react";

import PdfPreviewModal from "@/components/PdfPreviewModal";
import { Dialog, EmptyState, Spinner } from "@/components/ui/primitives";
import { buildGraphElements } from "@/lib/graphElements";
import { API_BASE_URL, getPublicSample, type PublicSampleResponse } from "@/services/api";

const ConceptGraphCanvas = lazy(() => import("@/components/ConceptGraphCanvas"));

const GRAPH_STATUS_LABEL: Record<string, string> = {
  GRAPH_READY: "Graph ready",
  GRAPH_PARTIAL: "Partial graph",
  READY_WITHOUT_GRAPH: "No validated graph",
};

/** The live, read-only public course. Requires the API; loads only when opened. */
export default function PublicSampleCourse({ open, onClose }: { open: boolean; onClose: () => void }): JSX.Element {
  const [sample, setSample] = useState<PublicSampleResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ title: string; url: string } | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setError(null);
    getPublicSample()
      .then((result) => { if (active) setSample(result); })
      .catch(() => { if (active) setError("The live public course is unavailable right now. The server may be waking up; try again in a minute."); });
    return () => { active = false; };
  }, [open]);

  const graph = useMemo(() => buildGraphElements(sample?.graph_context ?? []), [sample]);

  return (
    <>
      <Dialog
        open={open && preview === null}
        onClose={onClose}
        size="xl"
        icon={Radio}
        title={sample?.course_name ?? "Live uploaded course"}
        description="A read-only course processed by the live pipeline. Uploads and questions remain reviewer-only."
      >
        {error ? (
          <EmptyState icon={CloudOff} title="Couldn't reach the server" detail={error} />
        ) : !sample ? (
          <div className="grid h-[60dvh] place-items-center text-sm text-ink-muted"><Spinner label="Loading live course…" /></div>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-2 text-meta">
              <span className="badge-neutral tabular">{sample.documents.length} PDF{sample.documents.length === 1 ? "" : "s"}</span>
              <span className="badge-neutral tabular">{sample.graph_metadata.total_nodes} concepts</span>
              <span className="badge-accent">{GRAPH_STATUS_LABEL[sample.graph_status] ?? sample.graph_status}</span>
            </div>
            <div className="h-[62dvh] min-h-[360px]">
              <Suspense fallback={<div className="grid h-full place-items-center"><Spinner label="Loading concept map…" /></div>}>
                <ConceptGraphCanvas
                  nodes={graph.nodes}
                  edges={graph.edges}
                  caption="live extraction"
                  onOpenSource={(node) => {
                    if (!node.uploadId) return;
                    const pageSuffix = node.pageNumber ? `#page=${node.pageNumber}` : "";
                    setPreview({
                      title: node.pageNumber ? `${node.documentName || "Sample PDF"} · page ${node.pageNumber}` : node.documentName || "Sample PDF",
                      url: `${API_BASE_URL}/public/sample/uploads/${node.uploadId}/preview${pageSuffix}`,
                    });
                  }}
                />
              </Suspense>
            </div>
          </>
        )}
      </Dialog>
      <PdfPreviewModal isOpen={preview !== null} onClose={() => setPreview(null)} previewUrl={preview?.url ?? ""} title={preview?.title ?? "Public sample PDF"} />
    </>
  );
}
