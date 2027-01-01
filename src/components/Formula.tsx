import { createElement, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { parseLatex, type MathNode } from "@/lib/latex";
import { readableMath } from "@/lib/math";
import { cn } from "@/lib/utils";

function draw(node: MathNode, key: number): ReactNode {
  const { align, kind, ...attrs } = node.attrs ?? {};
  return createElement(node.tag, { key, ...attrs, ...(align ? { style: { textAlign: align } } : {}), ...(kind ? { class: `formula-${kind}` } : {}) },
    node.text ?? node.children?.map(draw));
}

/** A formula typeset by the browser. One it cannot read is shown as plain text. */
export function Formula({ latex, display = false }: { latex: string; display?: boolean }): JSX.Element {
  const nodes = useMemo(() => parseLatex(latex), [latex]);
  const box = useRef<HTMLSpanElement>(null);
  // Browsers don't break formulas across lines, so one wider than its column scrolls on its own line.
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const element = box.current;
    const column = element?.closest("p, li, td, th, h1, h2, h3, h4, .answer-prose");
    const math = element?.firstElementChild;
    if (!element || !column || !math || column.matches("td, th")) return undefined;
    const measure = () => {
      const style = getComputedStyle(column);
      setWide(math.getBoundingClientRect().width > column.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1);
    };
    measure();
    void document.fonts?.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(column);
    return () => observer.disconnect();
  }, [nodes]);

  if (!nodes) return <code>{readableMath(latex)}</code>;
  return (
    <span ref={box} className={cn("formula", display && "formula-display", wide && "formula-wide")} {...(wide ? { tabIndex: 0, role: "group", "aria-label": "Formula, scrolls sideways" } : {})}>
      {createElement("math", display ? { displaystyle: "true" } : {}, createElement("mrow", null, nodes.map(draw)))}
    </span>
  );
}
