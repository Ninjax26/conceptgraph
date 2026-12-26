import { useEffect, useRef, useState } from "react";
import { ExternalLink, FileText, RotateCw, X } from "lucide-react";

import { API_BASE_URL, privatePreview } from "@/services/api";
import { Spinner } from "@/components/ui/primitives";

interface PdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  previewUrl: string;
  title: string;
  /** Optional cited passage shown beside the page for comparison. */
  excerpt?: string;
}

/**
 * Page-level source viewer. Uses the existing permitted preview URL; no
 * third-party viewer or public proxy. Precise passage coordinates are not
 * available, so the cited excerpt is shown alongside the page instead.
 */
export default function PdfPreviewModal({ isOpen, onClose, previewUrl, title, excerpt }: PdfPreviewModalProps): JSX.Element | null {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    setLoaded(false);
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      previous?.focus?.();
    };
  }, [isOpen, previewUrl]);

  const personal = previewUrl.startsWith(API_BASE_URL + "/ingest/");
  const [pdf, setPdf] = useState<{source: string; href: string}>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!isOpen || !personal) return;
    const controller = new AbortController();
    let blob: string | undefined;
    setFailed(false);
    setPdf(undefined);
    void privatePreview(previewUrl.split("#")[0], controller.signal).then((result) => {
      if (controller.signal.aborted) return URL.revokeObjectURL(result);
      blob = result;
      setPdf({source: previewUrl, href: result + new URL(previewUrl, location.href).hash});
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); if (blob) URL.revokeObjectURL(blob); };
  }, [isOpen, previewUrl, personal, attempt]);
  const href = personal ? (pdf?.source === previewUrl ? pdf.href : undefined) : previewUrl;
  if (!isOpen) return null;
  const page = /#page=(\d+)/.exec(previewUrl)?.[1];

  return (
    <dialog
      ref={dialogRef}
      aria-label={`Source viewer: ${title}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialogRef.current) onClose(); }}
      className="m-auto h-[min(92dvh,1000px)] w-[calc(100%-1rem)] max-w-6xl overflow-visible rounded-xl bg-transparent p-0 text-ink backdrop:bg-[rgb(12_12_14/0.55)] backdrop:backdrop-blur-[2px]"
    >
      <div className="rise-in flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-overlay">
        <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
          <FileText className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Source viewer{page ? ` · page ${page}` : ""}</p>
            <h2 className="truncate text-sm font-semibold">{title}</h2>
          </div>
          <button type="button" className="icon-btn tooltip" data-tip="Reload" aria-label="Reload document" onClick={() => { setLoaded(false); setAttempt((value) => value + 1); }}>
            <RotateCw className="h-4 w-4" aria-hidden="true" />
          </button>
          <a className="btn-secondary btn-sm" href={href} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> New tab
          </a>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close source viewer">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {excerpt ? (
            <aside className="max-h-40 shrink-0 overflow-y-auto border-b border-line bg-surface-muted/50 p-4 md:max-h-none md:w-72 md:border-b-0 md:border-r">
              <p className="eyebrow">Cited passage</p>
              <p className="mt-2 text-[13.5px] leading-6"><span className="evidence-mark">{excerpt}</span></p>
              <p className="mt-3 text-meta text-ink-muted">Exact positions on the page aren't available. Compare this passage with the page shown.</p>
            </aside>
          ) : null}
          <div className="relative min-h-0 flex-1 bg-surface-muted">
            {!loaded ? (
              <div className="absolute inset-0 grid place-items-center text-sm text-ink-muted">{failed && personal ? <p role="alert">Could not load the PDF. Try Reload.</p> : <Spinner label="Loading page…" />}</div>
            ) : null}
            {href && <iframe key={attempt} className="relative h-full w-full" src={href} title={title} onLoad={() => setLoaded(true)} />}
          </div>
        </div>
        <p className="shrink-0 border-t border-line px-4 py-1.5 text-[11px] text-ink-muted">
          If the page doesn't appear, your session may have expired or the document was removed. Use Reload or open it in a new tab.
        </p>
      </div>
    </dialog>
  );
}
