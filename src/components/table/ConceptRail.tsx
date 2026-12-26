import { ArrowUpRight } from "lucide-react";

import { relationLabel, type GraphCanvasEdge, type GraphCanvasNode } from "@/components/ConceptGraphCanvas";
import { cn } from "@/lib/utils";

/** The question's concepts on one line. Arrows keep the direction stated in the course. */
export function ConceptRail({ nodes, edges, litKeys, onOpen }: {
  nodes: GraphCanvasNode[]; edges: GraphCanvasEdge[];
  /** Pages in focus, as "file#page". */
  litKeys: Set<string>;
  onOpen: () => void;
}): JSX.Element | null {
  if (!nodes.length) return null;
  const between = (a: string, b: string) => edges.find((edge) => (edge.source === a && edge.target === b) || (edge.source === b && edge.target === a));
  // Follow the links end to end where the graph is a simple path.
  const degree = (id: string) => edges.filter((edge) => edge.source === id || edge.target === id).length;
  const start = nodes.find((node) => degree(node.id) === 1 && edges.some((edge) => edge.source === node.id)) ?? nodes[0];
  const line = [start];
  while (line.length < nodes.length) {
    const last = line[line.length - 1];
    line.push(nodes.find((node) => !line.includes(node) && between(last.id, node.id)) ?? nodes.find((node) => !line.includes(node))!);
  }
  return (
    <button type="button" onClick={onOpen} className="rail group" aria-label={`Open the concept map: ${line.map((node) => node.label).join(", ")}`}>
      {line.map((node, index) => {
        const edge = index ? between(line[index - 1].id, node.id) : undefined;
        const lit = litKeys.has(`${node.documentName}#${node.pageNumber}`);
        return (
          <span key={node.id} className="contents">
            {index ? (
              <span className={cn("rail-link", edge && edge.source === node.id && "rail-link-back", !edge && "rail-link-none")}>
                <span>{edge ? relationLabel(edge.relationType) : ""}</span>
              </span>
            ) : null}
            <span className={cn("rail-node", lit && "rail-node-lit")}><i aria-hidden="true" />{node.label}</span>
          </span>
        );
      })}
      <ArrowUpRight className="ml-3 h-4 w-4 shrink-0 opacity-60 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
  );
}
