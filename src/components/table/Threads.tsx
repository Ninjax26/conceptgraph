import { useCallback, useEffect, useRef, type RefObject } from "react";

/**
 * Threads between answer lines and the sentences behind them.
 *
 * Both ends are ordinary elements that move independently (pages fly, lift and
 * reflow), so endpoints are measured rather than computed. Measuring only runs
 * for a moment after something changes.
 */
export function Threads({ stage, ids, shown, active, broken, signal, over = false }: {
  stage: RefObject<HTMLElement>;
  ids: number[];
  shown: number;
  active: number | null;
  /** A refusal: the pages were read, but nothing on them answers. */
  broken: boolean;
  /** Changes whenever the pages may move. */
  signal: string;
  /** The one thread drawn on top of the paper; the rest pass behind it. */
  over?: boolean;
}): JSX.Element {
  const svg = useRef<SVGSVGElement>(null);
  const until = useRef(0);
  const frame = useRef(0);

  const measure = useCallback(() => {
    const root = stage.current;
    const layer = svg.current;
    if (!root || !layer) return;
    const base = root.getBoundingClientRect();
    layer.querySelectorAll<SVGGElement>("g[data-thread]").forEach((group) => {
      const id = group.dataset.thread;
      const from = root.querySelector(`[data-claim-end="${id}"]`)?.getBoundingClientRect();
      const target = root.querySelector(`[data-mark="${id}"]`);
      const sheet = target?.closest(".sheet")?.getBoundingClientRect();
      const to = target?.getClientRects()[0];
      if (!from || !to || !sheet) { group.style.visibility = "hidden"; return; }
      group.style.visibility = "";
      const x1 = from.left + from.width / 2 - base.left, y1 = from.top + from.height / 2 - base.top;
      const x2 = to.left - base.left - 3, y2 = to.top + to.height / 2 - base.top;
      const bend = Math.max(48, (x2 - x1) * 0.45);
      const d = `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`;
      group.querySelectorAll("path").forEach((path) => path.setAttribute("d", d));
      const pin = group.querySelector("circle");
      pin?.setAttribute("cx", String(x2));
      pin?.setAttribute("cy", String(y2));
    });
  }, [stage]);

  const run = useCallback((milliseconds: number) => {
    until.current = Math.max(until.current, performance.now() + milliseconds);
    if (frame.current) return;
    const tick = () => {
      measure();
      frame.current = performance.now() < until.current ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  }, [measure]);

  useEffect(() => { run(1300); }, [run, signal, shown]);
  useEffect(() => { run(450); }, [run, active]);
  useEffect(() => {
    const again = () => run(120);
    const observer = new ResizeObserver(again);
    if (stage.current) observer.observe(stage.current);
    window.addEventListener("resize", again);
    document.fonts?.ready.then(again).catch(() => undefined);
    return () => { observer.disconnect(); window.removeEventListener("resize", again); cancelAnimationFrame(frame.current); frame.current = 0; };
  }, [run, stage]);

  return (
    <svg ref={svg} className={over ? "threads threads-over" : "threads"} aria-hidden="true">
      {[...ids].sort((a, b) => Number(a === active) - Number(b === active)).map((id) => (
        <g key={id} data-thread={id} className={["thread", id < shown ? "thread-on" : "", active === id ? "thread-lit" : active !== null ? "thread-rest" : "", broken ? "thread-broken" : ""].join(" ")}>
          <path className="thread-case" pathLength={1} />
          <path className="thread-line" pathLength={1} />
          <circle r="3.5" />
        </g>
      ))}
    </svg>
  );
}
