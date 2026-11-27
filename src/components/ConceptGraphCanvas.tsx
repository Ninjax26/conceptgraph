import cytoscape, {
  type Core,
  type EdgeDefinition,
  type EdgeSingular,
  type NodeDefinition,
  type NodeSingular,
  type StylesheetStyle,
} from "cytoscape";
import {
  ArrowRight,
  ArrowUpRight,
  Crosshair,
  Eye,
  EyeOff,
  FileText,
  List,
  Maximize,
  Minimize,
  Minus,
  Network,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";

import { Segmented } from "@/components/ui/primitives";
import { THEME_EVENT, tokenColor } from "@/lib/theme";
import { cn } from "@/lib/utils";

export interface GraphCanvasNode {
  id: string;
  label: string;
  type?: string;
  description?: string;
  documentName?: string;
  pageNumber?: number | null;
  sectionHeading?: string;
  uploadId?: string;
  retrievalHop?: 0 | 1 | 2;
}

export interface GraphCanvasEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  relationType?: string;
  retrievalHop?: 1 | 2;
  documentName?: string;
}

interface ConceptGraphCanvasProps {
  nodes: GraphCanvasNode[];
  edges: GraphCanvasEdge[];
  onOpenSource?: (node: GraphCanvasNode) => void;
  layoutMode?: "auto" | "breadthfirst";
  /** Short context line shown in the toolbar, e.g. "Prepared illustration". */
  caption?: string;
  className?: string;
}

/* Relationship vocabulary. Direction is never reversed for layout. */
export const RELATIONS: Record<string, { label: string; arrow: string; dashed?: boolean; description: string }> = {
  PREREQUISITE_OF: { label: "Prerequisite of", arrow: "triangle", description: "Source should be learned before target" },
  PART_OF: { label: "Part of", arrow: "diamond", description: "Source is a component of target" },
  EXPLAINS: { label: "Explains", arrow: "vee", description: "Source explains target" },
  RELATED_TO: { label: "Related to", arrow: "none", dashed: true, description: "Undirected association" },
  CAUSES: { label: "Causes", arrow: "triangle-tee", description: "Source leads to target" },
  APPLIES_TO: { label: "Applies to", arrow: "square", description: "Source applies to target" },
};

export function relationLabel(value?: string): string {
  const key = (value || "RELATED_TO").toUpperCase();
  return RELATIONS[key]?.label ?? key.toLowerCase().split("_").join(" ");
}

function hopLabel(hop?: 0 | 1 | 2): string | null {
  if (hop === 0) return "Matches question";
  if (hop === 1) return "Direct prerequisite";
  if (hop === 2) return "Foundational prerequisite";
  return null;
}

function relationKey(edge: GraphCanvasEdge): string {
  return (edge.relationType || edge.label || "RELATED_TO").toUpperCase();
}

/**
 * Keep labels legible: small maps don't balloon, and large maps don't shrink
 * below a readable zoom. When the whole map can't fit, frame the retrieval
 * focus (concepts matched by the question and their prerequisites); the rest
 * stays reachable by panning, Fit, or the List view.
 */
function fitReadable(cy: Core, animate = false): void {
  const MIN = 0.8;
  const MAX = 1.1;
  const all = cy.elements(":visible");
  if (all.empty()) return;
  const focusNodes = cy.nodes("[retrievalHop >= 0]");
  cy.fit(all, 48);
  let target = all;
  if (cy.zoom() < MIN && focusNodes.nonempty()) {
    target = focusNodes.union(focusNodes.edgesWith(focusNodes));
    cy.fit(target, 48);
  }
  // When framing the focus, leave a little room for its neighbours.
  const zoom = Math.min(target === all ? MAX : 0.92, Math.max(MIN, cy.zoom()));
  if (!animate) {
    cy.zoom(zoom);
    cy.center(target);
    return;
  }
  cy.animate({ zoom, center: { eles: target } } as never, { duration: 280, easing: "ease-out-cubic" });
}

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function buildStyle(): StylesheetStyle[] {
  const c = {
    surface: tokenColor("surface"),
    canvas: tokenColor("canvas"),
    text: tokenColor("text"),
    secondary: tokenColor("text-secondary"),
    muted: tokenColor("text-muted"),
    accent: tokenColor("accent"),
    accentSoft: tokenColor("accent-soft"),
    edge: tokenColor("graph-edge"),
    highlight: tokenColor("highlight"),
  };
  const font = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  const style: StylesheetStyle[] = [
    {
      selector: "node",
      style: {
        shape: "ellipse",
        width: 30,
        height: 30,
        "background-color": c.surface,
        "border-width": 2,
        "border-color": c.secondary,
        label: "data(label)",
        color: c.text,
        "font-family": font,
        "font-size": 12,
        "font-weight": 500,
        "text-valign": "bottom",
        "text-halign": "center",
        "text-margin-y": 7,
        "text-wrap": "wrap",
        "text-max-width": "130px",
        "text-background-color": c.surface,
        "text-background-opacity": 0.88,
        "text-background-padding": "2px",
        "text-background-shape": "roundrectangle",
        "min-zoomed-font-size": 5,
        "overlay-opacity": 0,
        "transition-property": "width, height, border-width, border-color, background-color, opacity, underlay-opacity",
        "transition-duration": reducedMotion() ? 0 : 0.16,
      },
    },
    { selector: "node[retrievalHop = 0]", style: { "background-color": c.accent, "border-color": c.accent } },
    { selector: "node[retrievalHop = 1]", style: { "background-color": c.accentSoft, "border-color": c.accent, "border-width": 2.5 } },
    { selector: "node[retrievalHop = 2]", style: { "border-color": c.accent, "border-style": "dashed" } },
    { selector: "node[isUnlinked = 1]", style: { "border-style": "dotted", "border-color": c.muted, color: c.secondary } },
    {
      selector: "edge",
      style: {
        width: 1.5,
        "curve-style": "bezier",
        "line-color": c.edge,
        "target-arrow-color": c.edge,
        "target-arrow-shape": "triangle",
        "arrow-scale": 0.85,
        label: "data(displayLabel)",
        "font-family": font,
        "font-size": 10,
        "font-weight": 500,
        color: c.muted,
        "text-background-color": c.surface,
        "text-background-opacity": 0.92,
        "text-background-padding": "2px",
        "text-background-shape": "roundrectangle",
        "min-zoomed-font-size": 14,
        "overlay-opacity": 0,
        "transition-property": "line-color, target-arrow-color, width, opacity",
        "transition-duration": reducedMotion() ? 0 : 0.16,
      },
    },
  ];
  Object.entries(RELATIONS).forEach(([type, spec]) => {
    style.push({
      selector: `edge[relationType = "${type}"]`,
      style: { "target-arrow-shape": spec.arrow as never, "line-style": spec.dashed ? "dashed" : "solid", "line-dash-pattern": [5, 4] },
    });
  });
  style.push(
    { selector: "node.hover", style: { "border-color": c.accent, "border-width": 3 } },
    { selector: "node.match", style: { "underlay-color": c.highlight, "underlay-opacity": 1, "underlay-padding": 7, "underlay-shape": "ellipse" } },
    { selector: ".dim", style: { opacity: 0.22 } },
    { selector: "edge.active", style: { "line-color": c.accent, "target-arrow-color": c.accent, width: 2.5, color: c.text, "min-zoomed-font-size": 0, "z-index": 5 } },
    { selector: "node.active", style: { "border-color": c.accent } },
    {
      selector: "node.selected-node",
      style: {
        width: 44,
        height: 44,
        "border-width": 3,
        "border-color": c.accent,
        "underlay-color": c.accent,
        "underlay-opacity": 0.14,
        "underlay-padding": 9,
        "underlay-shape": "ellipse",
        "font-weight": 650,
        "font-size": 13,
        "z-index": 10,
      },
    },
    { selector: "edge.selected-edge", style: { "line-color": c.accent, "target-arrow-color": c.accent, width: 3.5, "min-zoomed-font-size": 0, color: c.text, "z-index": 10 } },
    { selector: ".filtered", style: { display: "none" } },
  );
  return style;
}

type Selection = { kind: "node"; id: string } | { kind: "edge"; id: string } | null;

export default function ConceptGraphCanvas({
  nodes, edges, onOpenSource, layoutMode = "auto", caption, className,
}: ConceptGraphCanvasProps): JSX.Element {
  const uid = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const fullscreenButtonRef = useRef<HTMLButtonElement | null>(null);
  const cyRef = useRef<Core | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [showUnlinked, setShowUnlinked] = useState(false);
  const [view, setView] = useState<"map" | "list">("map");
  const [query, setQuery] = useState("");
  const [hiddenRelations, setHiddenRelations] = useState<Set<string>>(new Set());
  const [fullscreen, setFullscreen] = useState(false);

  const connectedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    edges.forEach((edge) => { ids.add(edge.source); ids.add(edge.target); });
    return ids;
  }, [edges]);
  const unlinkedCount = Math.max(0, nodes.length - connectedNodeIds.size);
  const visibleNodes = useMemo(
    () => (edges.length === 0 || showUnlinked ? nodes : nodes.filter((node) => connectedNodeIds.has(node.id))),
    [connectedNodeIds, edges.length, nodes, showUnlinked],
  );
  const visibleNodeIds = useMemo(() => new Set(visibleNodes.map((node) => node.id)), [visibleNodes]);
  const visibleEdges = useMemo(
    () => edges.filter((edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)),
    [edges, visibleNodeIds],
  );
  const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const edgeById = useMemo(() => new Map(edges.map((edge) => [edge.id, edge])), [edges]);
  const nodeByIdRef = useRef(nodeById);
  nodeByIdRef.current = nodeById;
  const relationTypes = useMemo(() => [...new Set(visibleEdges.map(relationKey))].sort(), [visibleEdges]);
  const hasHops = useMemo(() => nodes.some((node) => node.retrievalHop !== undefined), [nodes]);

  const isHierarchy = useMemo(() => {
    if (visibleEdges.length === 0 || visibleEdges.length !== visibleNodes.length - 1) return false;
    if (!visibleEdges.every((edge) => ["PREREQUISITE_OF", "PART_OF"].includes(relationKey(edge)))) return false;
    const neighbors = new Map(visibleNodes.map((node) => [node.id, new Set<string>()]));
    visibleEdges.forEach((edge) => { neighbors.get(edge.source)?.add(edge.target); neighbors.get(edge.target)?.add(edge.source); });
    const seen = new Set<string>();
    const pending = [visibleNodes[0].id];
    while (pending.length) {
      const id = pending.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      neighbors.get(id)?.forEach((neighbor) => pending.push(neighbor));
    }
    return seen.size === visibleNodes.length;
  }, [visibleEdges, visibleNodes]);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [] as GraphCanvasNode[];
    return visibleNodes.filter((node) => node.label.toLowerCase().includes(term));
  }, [query, visibleNodes]);

  /* ---- Cytoscape lifecycle: one instance per mounted view ---- */
  useEffect(() => {
    if (!containerRef.current) return undefined;
    const cy = cytoscape({
      container: containerRef.current,
      elements: [],
      minZoom: 0.25,
      maxZoom: 2.8,
      boxSelectionEnabled: false,
      autoungrabify: false,
      style: buildStyle(),
    });
    cyRef.current = cy;
    // Development-only handle for interaction tests.
    if (import.meta.env.DEV) (window as unknown as { __cy?: Core }).__cy = cy;
    cy.on("tap", "node", (event) => setSelection({ kind: "node", id: (event.target as NodeSingular).id() }));
    cy.on("tap", "edge", (event) => setSelection({ kind: "edge", id: (event.target as EdgeSingular).id() }));
    cy.on("tap", (event) => { if (event.target === cy) setSelection(null); });
    cy.on("mouseover", "node", (event) => {
      (event.target as NodeSingular).addClass("hover");
      if (containerRef.current) containerRef.current.style.cursor = "pointer";
    });
    cy.on("mouseout", "node", (event) => {
      (event.target as NodeSingular).removeClass("hover");
      if (containerRef.current) containerRef.current.style.cursor = "";
    });
    cy.on("mouseover", "edge", () => { if (containerRef.current) containerRef.current.style.cursor = "pointer"; });
    cy.on("mouseout", "edge", () => { if (containerRef.current) containerRef.current.style.cursor = ""; });

    const restyle = () => { if (!cy.destroyed()) cy.style(buildStyle()); };
    window.addEventListener(THEME_EVENT, restyle);

    let frame = 0;
    let lastSize = "";
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const size = `${Math.round(rect.width)}x${Math.round(rect.height)}`;
      if (size === lastSize) return;
      lastSize = size;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (cy.destroyed()) return;
        cy.resize();
        // Refit when the container changes size (revealed tab, fullscreen,
        // pane resize). Pan/zoom is otherwise kept across selection and theme.
        if (cy.elements().length) fitReadable(cy);
      });
    });
    observer.observe(containerRef.current);
    return () => {
      window.removeEventListener(THEME_EVENT, restyle);
      observer.disconnect();
      cancelAnimationFrame(frame);
      cy.stop();
      cy.destroy();
      cyRef.current = null;
    };
  }, []);

  /* ---- Elements and deterministic layout, only when the data changes ---- */
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.stop();
    setSelection(null);
    cy.batch(() => {
      cy.elements().remove();
      if (!visibleNodes.length) return;
      const radius = Math.max(120, visibleNodes.length * 22);
      const elements: Array<NodeDefinition | EdgeDefinition> = [
        ...visibleNodes.map((node, index) => ({
          data: { ...node, isUnlinked: connectedNodeIds.has(node.id) ? 0 : 1 },
          // Deterministic seed positions so the same data always lays out the same way.
          position: {
            x: radius * Math.cos((2 * Math.PI * index) / visibleNodes.length),
            y: radius * Math.sin((2 * Math.PI * index) / visibleNodes.length),
          },
        })),
        ...visibleEdges.map((edge) => {
          const relationType = relationKey(edge);
          return { data: { ...edge, relationType, displayLabel: relationLabel(relationType) } };
        }),
      ];
      cy.add(elements);
    });
    if (!visibleNodes.length) return;
    cy.resize();
    const bounds = containerRef.current?.getBoundingClientRect();
    const horizontal = Boolean(bounds && bounds.width > bounds.height * 1.15);
    const layout = cy.layout(
      isHierarchy || layoutMode === "breadthfirst"
        ? {
          name: "breadthfirst",
          animate: false,
          directed: true,
          fit: true,
          padding: 56,
          spacingFactor: horizontal ? 1.15 : 1.35,
          avoidOverlap: true,
          nodeDimensionsIncludeLabels: true,
          // Lay prerequisite chains out left-to-right when the canvas is wide.
          transform: (_node: NodeSingular, position: { x: number; y: number }) => (horizontal ? { x: position.y * 1.6, y: position.x } : position),
        } as cytoscape.LayoutOptions
        : visibleEdges.length > 0
          ? {
            name: "cose",
            animate: false,
            randomize: false,
            fit: true,
            padding: 56,
            componentSpacing: 110,
            gravity: 0.2,
            idealEdgeLength: 78,
            edgeElasticity: 100,
            nodeRepulsion: 8_500,
            nodeOverlap: 16,
            nestingFactor: 0.8,
            numIter: 2_500,
            nodeDimensionsIncludeLabels: true,
          } as cytoscape.LayoutOptions
          : { name: "grid", animate: false, fit: true, padding: 56, avoidOverlap: true, condense: true, spacingFactor: 1.1 },
    );
    layout.run();
    fitReadable(cy);
  }, [connectedNodeIds, isHierarchy, layoutMode, visibleEdges, visibleNodes]);

  /* ---- Focus path: highlight selection, neighbours and prerequisite chain ---- */
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    cy.batch(() => {
      cy.elements().removeClass("dim active selected-node selected-edge");
      if (!selection) return;
      const target = cy.getElementById(selection.id);
      if (target.empty()) return;
      cy.elements().addClass("dim");
      if (selection.kind === "edge") {
        target.removeClass("dim").addClass("selected-edge");
        (target as EdgeSingular).connectedNodes().removeClass("dim").addClass("active");
        return;
      }
      const node = target as NodeSingular;
      node.removeClass("dim").addClass("selected-node");
      node.connectedEdges().forEach((edge) => {
        edge.removeClass("dim").addClass("active");
        edge.connectedNodes().removeClass("dim");
      });
      let frontier: NodeSingular[] = [node];
      const visited = new Set([node.id()]);
      for (let depth = 0; depth < 2; depth += 1) {
        const next: NodeSingular[] = [];
        frontier.forEach((current) => {
          current.incomers('edge[relationType = "PREREQUISITE_OF"]').forEach((item) => {
            const edge = item as EdgeSingular;
            edge.removeClass("dim").addClass("active");
            const prerequisite = edge.source();
            prerequisite.removeClass("dim").addClass("active");
            if (!visited.has(prerequisite.id())) { visited.add(prerequisite.id()); next.push(prerequisite); }
          });
        });
        frontier = next;
      }
    });
  }, [selection, visibleEdges, visibleNodes]);

  /* ---- Local view filters: search matches and relation types ---- */
  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;
    const ids = new Set(matches.map((node) => node.id));
    cy.batch(() => {
      cy.nodes().forEach((node) => { node.toggleClass("match", ids.has(node.id())); });
      cy.edges().forEach((edge) => { edge.toggleClass("filtered", hiddenRelations.has(String(edge.data("relationType")))); });
    });
  }, [matches, hiddenRelations, visibleEdges, visibleNodes]);

  /* ---- Fullscreen: Escape exits and focus returns to the toggle ---- */
  useEffect(() => {
    if (!fullscreen) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setFullscreen(false); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      fullscreenButtonRef.current?.focus();
    };
  }, [fullscreen]);

  const centerOn = useCallback((id: string) => {
    const cy = cyRef.current;
    const element = cy?.getElementById(id);
    if (!cy || !element || element.empty()) return;
    const zoom = Math.max(cy.zoom(), 1);
    if (reducedMotion()) {
      cy.zoom(zoom);
      cy.center(element);
    } else {
      cy.animate({ center: { eles: element }, zoom }, { duration: 260, easing: "ease-out-cubic" });
    }
  }, []);

  const selectNode = useCallback((id: string, center = true) => {
    setSelection({ kind: "node", id });
    if (center && view === "map") centerOn(id);
  }, [centerOn, view]);

  const zoomBy = (factor: number) => {
    const cy = cyRef.current;
    if (!cy) return;
    const level = Math.min(cy.maxZoom(), Math.max(cy.minZoom(), cy.zoom() * factor));
    const renderedPosition = { x: cy.width() / 2, y: cy.height() / 2 };
    if (reducedMotion()) cy.zoom({ level, renderedPosition });
    else cy.animate({ zoom: { level, renderedPosition } } as never, { duration: 180, easing: "ease-out-cubic" });
  };
  const fit = () => {
    const cy = cyRef.current;
    if (!cy) return;
    if (reducedMotion()) cy.fit(cy.elements(":visible"), 48);
    else cy.animate({ fit: { eles: cy.elements(":visible"), padding: 48 } }, { duration: 280, easing: "ease-out-cubic" });
  };
  const reset = () => {
    setSelection(null);
    setQuery("");
    setHiddenRelations(new Set());
    requestAnimationFrame(() => { if (cyRef.current) fitReadable(cyRef.current, !reducedMotion()); });
  };

  const selectedNode = selection?.kind === "node" ? nodeById.get(selection.id) ?? null : null;
  const selectedEdge = selection?.kind === "edge" ? edgeById.get(selection.id) ?? null : null;
  const nodeRelations = selectedNode
    ? edges.filter((edge) => edge.source === selectedNode.id || edge.target === selectedNode.id)
    : [];
  const sparse = edges.length > 0 && edges.length < Math.max(1, Math.ceil(nodes.length / 3));
  const listNodes = useMemo(
    () => [...(query.trim() ? matches : visibleNodes)].sort((a, b) =>
      (a.retrievalHop ?? 9) - (b.retrievalHop ?? 9) || a.label.localeCompare(b.label)),
    [matches, query, visibleNodes],
  );

  return (
    <div
      ref={shellRef}
      className={cn(
        "flex min-h-0 flex-col overflow-hidden border-line bg-surface",
        fullscreen ? "fixed inset-0 z-[90] rounded-none border-0" : "h-full rounded-lg border",
        className,
      )}
      role={fullscreen ? "dialog" : undefined}
      aria-modal={fullscreen ? true : undefined}
      aria-label={fullscreen ? "Concept map, full screen" : undefined}
    >
      {/* Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-2.5 py-2">
        <label className="relative min-w-[9rem] flex-1 sm:max-w-[15rem]">
          <span className="sr-only">Search concepts in this map</span>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches[0]) { event.preventDefault(); selectNode(matches[0].id); }
              if (event.key === "Escape") setQuery("");
            }}
            placeholder="Find a concept"
            className="field h-8 pl-8 pr-7 text-toolbar"
            aria-describedby={`${uid}-search-status`}
          />
          {query ? (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-1 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-ink-muted hover:text-ink">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>
        <span id={`${uid}-search-status`} className="sr-only" aria-live="polite">
          {query.trim() ? `${matches.length} matching ${matches.length === 1 ? "concept" : "concepts"}. Press Enter to select the first.` : ""}
        </span>
        <Segmented
          label="Concept map view"
          value={view}
          onChange={setView}
          options={[{ value: "map", label: "Map", icon: Network }, { value: "list", label: "List", icon: List }]}
        />
        <div className="ml-auto flex items-center">
          {view === "map" ? (
            <>
              <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="Zoom out" aria-label="Zoom out" onClick={() => zoomBy(0.8)}><Minus className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="Zoom in" aria-label="Zoom in" onClick={() => zoomBy(1.25)}><Plus className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="Fit to view" aria-label="Fit map to view" onClick={fit}><Crosshair className="h-4 w-4" aria-hidden="true" /></button>
            </>
          ) : null}
          <button type="button" className="icon-btn tooltip h-8 w-8" data-tip="Reset view" aria-label="Reset selection, search and filters" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden="true" /></button>
          <button
            ref={fullscreenButtonRef}
            type="button"
            className="icon-btn tooltip tooltip-end h-8 w-8"
            data-tip={fullscreen ? "Exit full screen" : "Full screen"}
            aria-label={fullscreen ? "Exit full screen" : "Open map full screen"}
            aria-pressed={fullscreen}
            onClick={() => setFullscreen((value) => !value)}
          >
            {fullscreen ? <Minimize className="h-4 w-4" aria-hidden="true" /> : <Maximize className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Legend and local filters */}
      <div className="flex shrink-0 items-center gap-x-3 gap-y-1.5 overflow-x-auto whitespace-nowrap border-b border-line px-3 py-1.5 text-meta text-ink-muted [scrollbar-width:none] sm:flex-wrap sm:whitespace-normal">
        <span className="tabular">
          {visibleNodes.length} concepts · {visibleEdges.length} relationships{caption ? ` · ${caption}` : ""}
        </span>
        {relationTypes.length ? <span className="hidden h-3 w-px bg-line sm:block" aria-hidden="true" /> : null}
        <span className="flex shrink-0 items-center gap-1 sm:flex-wrap" role="group" aria-label="Show or hide relationship types (view only)">
          {relationTypes.map((type) => {
            const hidden = hiddenRelations.has(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={!hidden}
                title={`${RELATIONS[type]?.description ?? relationLabel(type)}. ${hidden ? "Show" : "Hide"} in this view.`}
                onClick={() => setHiddenRelations((current) => {
                  const next = new Set(current);
                  if (next.has(type)) next.delete(type); else next.add(type);
                  return next;
                })}
                className={cn(
                  "inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2 text-[11.5px] font-medium transition-colors duration-100",
                  hidden ? "border-dashed border-line-control/60 text-ink-muted line-through" : "border-line bg-surface-muted text-ink-secondary hover:border-line-control",
                )}
              >
                <RelationGlyph type={type} />
                {relationLabel(type)}
              </button>
            );
          })}
        </span>
        {hasHops ? (
          <span className="flex shrink-0 items-center gap-2.5" aria-label="Node legend">
            <LegendDot variant="match" label="Matches question" />
            <LegendDot variant="one" label="1 hop" />
            <LegendDot variant="two" label="2 hops" />
          </span>
        ) : null}
        {unlinkedCount > 0 && edges.length > 0 ? (
          <button type="button" aria-pressed={showUnlinked} onClick={() => { setSelection(null); setShowUnlinked((value) => !value); }} className="btn-ghost btn-sm ml-auto -my-1 min-h-7">
            {showUnlinked ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            {showUnlinked ? "Hide" : "Show"} {unlinkedCount} unlinked
          </button>
        ) : null}
      </div>
      {sparse ? (
        <p className="shrink-0 border-b border-line bg-warning-soft px-3 py-1.5 text-meta text-warning">
          Sparse graph: {edges.length} source-backed {edges.length === 1 ? "relationship" : "relationships"} for {nodes.length} concepts. Unlinked concepts are hidden until you show them.
        </p>
      ) : null}

      {/* Canvas and list share the same selection */}
      <div className="relative min-h-0 flex-1">
        <div className={cn("graph-field absolute inset-0", view === "list" && "invisible")} aria-hidden={view === "list"}>
          <div ref={containerRef} className="absolute inset-0" role="img" aria-label={`Concept map with ${visibleNodes.length} concepts and ${visibleEdges.length} relationships. Use the List view for keyboard access.`} />
          {visibleEdges.length === 0 && visibleNodes.length > 0 ? (
            <p className="pointer-events-none absolute inset-x-3 bottom-3 mx-auto w-fit rounded-full border border-line bg-surface px-3 py-1 text-center text-meta text-ink-secondary shadow-lift">
              No validated relationships were extracted. These concepts remain searchable.
            </p>
          ) : null}
          {view === "map" && !selection && visibleNodes.length > 0 ? (
            <p className="pointer-events-none absolute bottom-3 right-3 hidden rounded-md bg-surface/90 px-2 py-1 text-[11px] text-ink-muted sm:block">
              Select a concept to trace its connections · scroll to zoom · drag to pan
            </p>
          ) : null}
        </div>
        {view === "list" ? (
          <ConceptList
            nodes={listNodes}
            edges={edges}
            nodeById={nodeById}
            selectedId={selectedNode?.id ?? null}
            onSelect={(id) => selectNode(id, false)}
            onOpenSource={onOpenSource}
            emptyLabel={query.trim() ? "No concepts match this search." : "No concepts to list."}
          />
        ) : null}
      </div>

      {/* Inspector */}
      <div className="shrink-0 border-t border-line" aria-live="polite">
        {selectedNode ? (
          <NodeInspector
            node={selectedNode}
            relations={nodeRelations}
            nodeById={nodeById}
            onSelect={(id) => selectNode(id)}
            onClose={() => setSelection(null)}
            onOpenSource={onOpenSource}
          />
        ) : selectedEdge ? (
          <EdgeInspector edge={selectedEdge} nodeById={nodeById} onSelect={(id) => selectNode(id)} onClose={() => setSelection(null)} />
        ) : (
          <p className="px-3 py-2.5 text-meta text-ink-muted">
            Map membership is not evidence for an answer. Open a concept's source page to verify it.
          </p>
        )}
      </div>
    </div>
  );
}

function RelationGlyph({ type }: { type: string }): JSX.Element {
  const spec = RELATIONS[type];
  const head = spec?.arrow ?? "triangle";
  return (
    <svg width="22" height="8" viewBox="0 0 22 8" aria-hidden="true" className="shrink-0 text-ink-secondary">
      <line x1="1" y1="4" x2={head === "none" ? 21 : 15} y2="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray={spec?.dashed ? "3 2" : undefined} />
      {head === "triangle" || head === "triangle-tee" ? <path d="M14 0.8 L21 4 L14 7.2Z" fill="currentColor" /> : null}
      {head === "triangle-tee" ? <line x1="12.5" y1="0.5" x2="12.5" y2="7.5" stroke="currentColor" strokeWidth="1.5" /> : null}
      {head === "vee" ? <path d="M14 0.8 L21 4 L14 7.2" fill="none" stroke="currentColor" strokeWidth="1.5" /> : null}
      {head === "diamond" ? <path d="M13.5 4 L17.25 0.8 L21 4 L17.25 7.2Z" fill="currentColor" /> : null}
      {head === "square" ? <rect x="15" y="1.25" width="5.5" height="5.5" fill="currentColor" /> : null}
    </svg>
  );
}

function LegendDot({ variant, label }: { variant: "match" | "one" | "two"; label: string }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden="true"
        className={cn(
          "h-2.5 w-2.5 rounded-full border-2",
          variant === "match" && "border-accent bg-accent",
          variant === "one" && "border-accent bg-accent-soft",
          variant === "two" && "border-dashed border-accent bg-surface",
        )}
      />
      {label}
    </span>
  );
}

function SourceLine({ node }: { node: GraphCanvasNode }): JSX.Element {
  return (
    <p className="flex min-w-0 items-center gap-1.5 text-meta text-ink-muted">
      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{node.documentName || "Source PDF unavailable"}</span>
      <span className="shrink-0 font-mono text-[11px]">{node.pageNumber ? `p. ${node.pageNumber}` : ""}</span>
    </p>
  );
}

function NodeInspector({ node, relations, nodeById, onSelect, onClose, onOpenSource }: {
  node: GraphCanvasNode;
  relations: GraphCanvasEdge[];
  nodeById: Map<string, GraphCanvasNode>;
  onSelect: (id: string) => void;
  onClose: () => void;
  onOpenSource?: (node: GraphCanvasNode) => void;
}): JSX.Element {
  const hop = hopLabel(node.retrievalHop);
  return (
    <section aria-label={`Concept: ${node.label}`} className="rise-in max-h-[45vh] overflow-y-auto px-3.5 py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold leading-snug text-ink">{node.label}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {node.type ? <span className="badge-neutral capitalize">{node.type.toLowerCase()}</span> : null}
            {hop ? <span className="badge-accent">{hop}</span> : null}
          </div>
        </div>
        <button type="button" className="icon-btn -mr-1 h-8 w-8" aria-label="Close concept details" onClick={onClose}><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <p className="mt-2 text-[13px] leading-6 text-ink-secondary">{node.description || "No description was extracted for this concept."}</p>
      {relations.length ? (
        <ul className="mt-2.5 space-y-0.5" aria-label="Relationships">
          {relations.slice(0, 8).map((edge) => {
            const outgoing = edge.source === node.id;
            const other = nodeById.get(outgoing ? edge.target : edge.source);
            return (
              <li key={edge.id}>
                <button type="button" onClick={() => other && onSelect(other.id)} className="group flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-[13px] hover:bg-surface-hover">
                  <RelationGlyph type={relationKey(edge)} />
                  {outgoing ? (
                    <>
                      <span className="shrink-0 text-ink-muted">{relationLabel(relationKey(edge))}</span>
                      <span className="truncate font-medium text-ink group-hover:text-accent">{other?.label ?? "Unknown concept"}</span>
                    </>
                  ) : (
                    <>
                      <span className="truncate font-medium text-ink group-hover:text-accent">{other?.label ?? "Unknown concept"}</span>
                      <span className="shrink-0 text-ink-muted">· {relationLabel(relationKey(edge)).toLowerCase()} this</span>
                    </>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
        <div className="min-w-0">
          <SourceLine node={node} />
          {node.sectionHeading ? <p className="truncate pl-5 text-[11px] text-ink-muted">{node.sectionHeading}</p> : null}
        </div>
        {node.uploadId && onOpenSource ? (
          <button type="button" className="btn-secondary btn-sm" onClick={() => onOpenSource(node)}>
            View source <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </section>
  );
}

function EdgeInspector({ edge, nodeById, onSelect, onClose }: {
  edge: GraphCanvasEdge;
  nodeById: Map<string, GraphCanvasNode>;
  onSelect: (id: string) => void;
  onClose: () => void;
}): JSX.Element {
  const source = nodeById.get(edge.source);
  const target = nodeById.get(edge.target);
  const type = relationKey(edge);
  return (
    <section aria-label="Relationship details" className="rise-in px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow">Relationship</p>
        <button type="button" className="icon-btn -mr-1 -mt-1 h-8 w-8" aria-label="Close relationship details" onClick={onClose}><X className="h-4 w-4" aria-hidden="true" /></button>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px]">
        <button type="button" className="font-semibold text-ink hover:text-accent" onClick={() => source && onSelect(source.id)}>{source?.label ?? edge.source}</button>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2 py-0.5 text-meta font-medium text-accent">
          {relationLabel(type)} <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </span>
        <button type="button" className="font-semibold text-ink hover:text-accent" onClick={() => target && onSelect(target.id)}>{target?.label ?? edge.target}</button>
      </div>
      <p className="mt-1.5 text-meta text-ink-muted">{RELATIONS[type]?.description ?? "Extracted relationship"}{edge.documentName ? ` · from ${edge.documentName}` : ""}</p>
    </section>
  );
}

function ConceptList({ nodes, edges, nodeById, selectedId, onSelect, onOpenSource, emptyLabel }: {
  nodes: GraphCanvasNode[];
  edges: GraphCanvasEdge[];
  nodeById: Map<string, GraphCanvasNode>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onOpenSource?: (node: GraphCanvasNode) => void;
  emptyLabel: string;
}): JSX.Element {
  if (!nodes.length) return <p className="p-4 text-sm text-ink-muted">{emptyLabel}</p>;
  return (
    <ul className="scroll-pane absolute inset-0 divide-y divide-line bg-surface" aria-label="Concepts">
      {nodes.map((node) => {
        const outgoing = edges.filter((edge) => edge.source === node.id);
        const selected = node.id === selectedId;
        return (
          <li key={node.id} className={cn("px-3 py-2.5", selected && "bg-accent-soft/60")}>
            <div className="flex items-start gap-2">
              <button type="button" aria-pressed={selected} onClick={() => onSelect(node.id)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[14px] font-medium text-ink">{node.label}</span>
                <span className="mt-0.5 block text-meta text-ink-muted">
                  {[hopLabel(node.retrievalHop), node.documentName, node.pageNumber ? `p. ${node.pageNumber}` : null].filter(Boolean).join(" · ") || "Concept"}
                </span>
              </button>
              {node.uploadId && onOpenSource ? (
                <button type="button" className="btn-ghost btn-sm shrink-0" onClick={() => onOpenSource(node)} aria-label={`View source for ${node.label}`}>
                  Source <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {outgoing.length ? (
              <ul className="mt-1.5 space-y-0.5 pl-0.5">
                {outgoing.map((edge) => (
                  <li key={edge.id} className="flex items-center gap-1.5 text-meta text-ink-secondary">
                    <RelationGlyph type={relationKey(edge)} />
                    <span className="text-ink-muted">{relationLabel(relationKey(edge))}</span>
                    <button type="button" className="truncate font-medium text-ink hover:text-accent" onClick={() => onSelect(edge.target)}>
                      {nodeById.get(edge.target)?.label ?? edge.target}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
