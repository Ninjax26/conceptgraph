import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * Draws one thread from the citation under the pointer (or keyboard focus) to
 * its passage in the sources pane. Does nothing while that pane is hidden.
 */
export function CitationThread({ stage, enabled, onHover }: {
  stage: RefObject<HTMLElement>; enabled: boolean; onHover: (index: number | null) => void;
}): JSX.Element | null {
  const [cite, setCite] = useState<HTMLElement | null>(null);
  const group = useRef<SVGGElement>(null);
  const report = useRef(onHover);
  report.current = onHover;

  useEffect(() => {
    const root = stage.current;
    if (!root || !enabled) { setCite(null); return undefined; }
    const enter = (event: Event) => {
      const next = (event.target as Element).closest?.<HTMLElement>("[data-cite]") ?? null;
      setCite(next);
      report.current(next ? Number(next.dataset.cite) : null);
    };
    const leave = () => { setCite(null); report.current(null); };
    root.addEventListener("mouseover", enter);
    root.addEventListener("focusin", enter);
    root.addEventListener("focusout", leave);
    root.addEventListener("mouseleave", leave);
    return () => {
      root.removeEventListener("mouseover", enter); root.removeEventListener("focusin", enter);
      root.removeEventListener("focusout", leave); root.removeEventListener("mouseleave", leave);
      report.current(null);
    };
  }, [enabled, stage]);

  useEffect(() => {
    const root = stage.current;
    if (!cite || !root) return undefined;
    let frame = 0;
    // The passage scrolls into view while the thread is drawn, so follow it.
    const tick = () => {
      const from = cite.getBoundingClientRect(), base = root.getBoundingClientRect();
      const card = root.querySelector<HTMLElement>(`#live-source-${cite.dataset.cite}`)?.getBoundingClientRect();
      const pane = root.querySelector<HTMLElement>(`#live-source-${cite.dataset.cite}`)?.closest(".scroll-pane")?.getBoundingClientRect();
      const visible = Boolean(card && pane && card.width && cite.isConnected);
      if (group.current) group.current.style.visibility = visible ? "" : "hidden";
      if (visible && card && pane) {
        const x1 = from.right - base.left, y1 = from.top + from.height / 2 - base.top;
        const x2 = card.left - base.left, y2 = Math.min(pane.bottom - 12, Math.max(pane.top + 12, card.top + 26)) - base.top;
        const bend = Math.max(40, (x2 - x1) * 0.5);
        const d = `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
        group.current?.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
        group.current?.querySelector("circle")?.setAttribute("cx", String(x2));
        group.current?.querySelector("circle")?.setAttribute("cy", String(y2));
      }
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [cite, stage]);

  if (!cite) return null;
  return (
    <svg className="threads threads-over threads-live" aria-hidden="true">
      <g key={cite.dataset.cite} ref={group} className="thread thread-on thread-lit"><path className="thread-case" pathLength={1} /><path className="thread-line" pathLength={1} /><circle r="4" /></g>
    </svg>
  );
}
