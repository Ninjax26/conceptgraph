import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";

import { MarkedText, pageKey, type SheetMark, type SheetPage } from "./Sheet";

/** A page brought up close. Arrow keys turn through the whole course. */
export function PageReader({ pages, at, marks, onTurn, onClose, onOpenPdf }: {
  pages: SheetPage[]; at: number; marks: SheetMark[];
  onTurn: (index: number) => void; onClose: () => void; onOpenPdf: (page: SheetPage) => void;
}): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  const page = pages[at];
  const turn = (step: number) => { const next = at + step; if (next >= 0 && next < pages.length) onTurn(next); };
  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement as HTMLElement | null;
    if (element && !element.open) element.showModal();
    return () => { element?.close(); previous?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="reader"
      aria-label={`${page.file}, page ${page.page}: ${page.title}`}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === dialog.current) onClose(); }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") { event.preventDefault(); turn(1); }
        if (event.key === "ArrowLeft") { event.preventDefault(); turn(-1); }
      }}
    >
      <div className="reader-inner">
        <button type="button" className="reader-turn" onClick={() => turn(-1)} disabled={at === 0} aria-label="Previous page"><ChevronLeft className="h-6 w-6" aria-hidden="true" /></button>
        <motion.article
          key={pageKey(page.file, page.page)}
          initial={{ opacity: 0, y: 14, rotate: -0.6 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className={`reader-page ${page.scanned ? "sheet-scan" : ""}`}
        >
          <header className="flex items-center justify-between gap-4 font-mono text-[12px]">
            <span className="truncate">{page.file}</span><span className="tabular shrink-0">page {page.page}</span>
          </header>
          <h2 className="mt-6 font-serif text-[clamp(26px,3.4vw,38px)] font-medium leading-[1.12] tracking-[-0.015em]">{page.title}</h2>
          <div className="mt-5 space-y-4 font-serif text-[clamp(17px,1.5vw,20px)] leading-[1.7]">
            {page.text.split(/\n\s*\n/).map((paragraph, index) => <p key={index}><MarkedText text={paragraph} marks={marks} /></p>)}
          </div>
          {page.scanned ? <p className="mt-6 text-[13px] leading-5 opacity-75">This page is an image-only scan. The text shown is the reference it was made from; reading it by OCR is tested separately.</p> : null}
          <button type="button" className="btn-ink mt-8" onClick={() => onOpenPdf(page)}>Open this page of the PDF <ArrowUpRight className="h-4 w-4" aria-hidden="true" /></button>
        </motion.article>
        <button type="button" className="reader-turn" onClick={() => turn(1)} disabled={at === pages.length - 1} aria-label="Next page"><ChevronRight className="h-6 w-6" aria-hidden="true" /></button>
        <button type="button" className="reader-close" onClick={onClose} aria-label="Put the page back"><X className="h-5 w-5" aria-hidden="true" /></button>
        <p className="reader-count tabular" aria-live="polite">Page {at + 1} of {pages.length} in this course</p>
      </div>
    </dialog>
  );
}
