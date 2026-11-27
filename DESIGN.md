# ConceptGraph — DESIGN.md

**Version:** 1.1 · 27 November 2026<br>
**Design direction:** The Evidence Atlas — a calm research desk with a precision knowledge-graph instrument.<br>
**Audience:** Claude Code / Claude Desktop / coding agents implementing the ConceptGraph frontend.<br>
**Scope:** Frontend redesign, interaction polish and accessibility. Preserve product behavior, authorization, data provenance and backend contracts.

## 1. Product intent

ConceptGraph is a document-grounded learning and research application, not a generic AI chat wrapper. Users should be able to ask a question, inspect the passages that support its answer, explore related concepts, and understand the limits of the evidence. The UI should make this relationship between question, answer, graph and original document tangible.

The public repository documents React, TypeScript, Vite and Cytoscape.js; a FastAPI backend; PDF ingestion; typed concept relationships; vector-only, one-hop and two-hop retrieval; source-page citations; grounded refusals; and separate vector readiness and graph readiness. It also documents an unauthenticated saved sample and an authenticated reviewer dashboard. Preserve that distinction.

Primary journeys:
- Visitor: understand the product → open the saved sample → ask/select a prepared question → inspect source and graph → learn how live mode differs.
- Reviewer: authenticate → select or create a course if supported → upload a PDF → follow real processing status → ask a question → inspect evidence and graph → compare retrieval modes deliberately.
- Learner: revisit concepts and passages, follow prerequisite relationships, and use practice questions where already supported.

Do not invent accounts, chat history persistence, collaboration, bookmarks, confidence scores, streaming, OCR coordinates, automatic version reconciliation, or other features. If an interaction needs an unavailable API, label it as proposed and defer it. Do not change the retrieval algorithm or safety thresholds for aesthetic reasons.

## 2. Visual references and synthesis

Use these public Refero style pages as **inspiration only**; their extracted style descriptions are not official brand specifications. Do not install Refero MCP, connect accounts, clone brand assets or copy a product's UI wholesale.

| Reference | Transfer to ConceptGraph | Do not copy |
|---|---|---|
| [Linear](https://styles.refero.design/style/90ce5883-bb24-4466-93f7-801cd617b0d1) | Compact controls, restrained dark surfaces, disciplined type and borders | Acid-lime branding, issue-tracker layouts |
| [Perplexity](https://styles.refero.design/style/e9fff87a-63ce-4c19-840f-98233db62f58) | Quiet research composition, warm reading surface, prominent query field | Logo, exact typography or layout |
| [Notion](https://styles.refero.design/style/2bf4c61f-de10-4614-ba1b-20c0453bd2a9) | Comfortable document reading, subtle chrome and predictable hierarchy | Illustrations, branding or page editor |
| [Raycast](https://styles.refero.design/style/3b6a17f0-3bdf-418c-a95e-0b89e5a8b2f8) | Compact command-like toolbars and precise focus feedback | Coral identity or decorative hero graphics |

The original identity should combine an editorial reading surface with a quiet, precision-engineered graph canvas. **Color direction is delegated to Claude:** choose the best palette after inspecting the current frontend and the popular styles at [Refero](https://styles.refero.design/?sort=popular). The previous evergreen/teal/mint theme is explicitly rejected; do not use green-tinted backgrounds or green as the brand accent. Green may be used sparingly for semantic success states only. Do not default to a generic blue/purple AI palette either. Explore distinctive non-green directions, select the strongest one based on product fit, and implement it consistently. Use light mode as the default when no user preference exists; offer a complete dark theme if supported by the current frontend. Keep the same semantic meanings and component structure in both modes. No mixed-theme panels unless a user explicitly chooses them.

**Design qualities:** scholarly, technical, trustworthy, compact but not crowded, deliberately interactive. Every visual effect must clarify information, state, or spatial relationships.

## 3. Design tokens

### Art direction and palette selection — Claude owns the decision

No brand hex values are prescribed. Before coding, inspect the current UI and compare at least three distinctly different non-green palettes inspired by relevant Refero styles. Consider neutral editorial, sophisticated chromatic and technical research-oriented directions, without treating any example as a mandatory color choice. Evaluate each for distinctiveness, reading comfort, graph legibility, accessibility, light/dark coherence and suitability for a serious learning product. Select the strongest direction independently; no user approval round is required for this palette decision. Explain the rationale briefly in the implementation summary, record the final hex values in the design system, and use those values consistently across all screens.

Implement the following semantic CSS custom properties for both themes and map existing Tailwind/shadcn tokens to them. Reuse existing theme utilities and avoid parallel token systems. Choose actual colors yourself and verify foreground/background contrast, interactive states, and graph readability before finalizing. Reserve semantic status colors for their intended meanings; do not let success green become the visual identity.

| CSS variable | Purpose |
|---|---|
| `--canvas` | App background |
| `--surface` | Main panels |
| `--surface-muted` | Secondary background |
| `--surface-hover` | Hover and active rows |
| `--border` | Non-essential dividers |
| `--border-control` | Essential control outlines |
| `--text` | Main text |
| `--text-secondary` | Secondary text |
| `--text-muted` | Metadata |
| `--accent` | Primary action and selection, non-green |
| `--accent-foreground` | Text on accent |
| `--accent-soft` | Selected rows and chips |
| `--focus` | Visible focus rings |
| `--success` | Completed states only |
| `--warning` | Partial or attention |
| `--danger` | Errors and destructive actions |
| `--info` | Informational state |
| `--graph-edge` | Default relationships |

Prefer solid surfaces. Shadows only for floating overlays (e.g. `0 8px 24px rgb(0 0 0 / 0.12)`). Do not use gradient text, glass cards, background glows or large drop shadows. Graph color is semantic, never decorative.

### Typography

- UI: locally available Inter or system sans-serif; do not add external font requests. `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- Reading: same sans at generous line height; optional local Georgia for a short landing-page headline, not for dense UI.
- Technical metadata: `ui-monospace, SFMono-Regular, Consolas, monospace` for IDs, timings and retrieval values only. Tabular numerals for metrics.

| Role | Size / line-height | Weight |
|---|---|---|
| Landing headline | 48–64px / 1.06 (mobile 36px) | 550–650 |
| Workspace title | 26–30px / 1.2 | 600 |
| Section heading | 18–20px / 1.35 | 600 |
| Reading answer | 16px / 1.7 | 400 |
| UI labels and body | 14px / 1.5 | 400–500 |
| Compact toolbar | 13px / 1.4 | 500 |
| Metadata | 12px / 1.5 | 400–500 |

Use restrained negative tracking on headings only; keep body tracking normal. Avoid excessive uppercase, tiny text, huge headings within authenticated screens and multiple competing display fonts.

### Geometry

Spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 96px. Base 4px. Button radius 8px; panels 12px; large composer 14px; pills only for status, citation or filter chips. Borders 1px. Standard controls 36–40px high; touch actions 44px target. Icons 16/20px using the existing icon set; no emoji as product chrome. Use one primary action per region and maintain 16–24px internal panel padding.

## 4. Information architecture and navigation

Retain existing routes, deep links, access controls and sample URLs. The labels below are a recommended grouping, not a mandate to add pages or API endpoints.

- **Workspace:** Ask / Concept map (one coordinated workspace, not isolated tools).
- **Library:** Courses and documents with ingestion status.
- **Practice:** Existing citation-backed practice features only.
- **Compare:** Existing retrieval comparison, optionally integrated as an advanced workspace tab.
- **System details:** Existing diagnostic panels under disclosure, rather than dominating the learner UI.

Left navigation: wordmark, current course selector, task navigation, collapsible secondary links, sample/live indicator and existing account controls. Desktop width 232px, compact 64px. Retain visible selected course in the query area even with sidebar collapsed. Show labels on icon hover/focus; mobile uses a drawer. Do not imply that switching course preserves query results from another course; scope all rendered data to the active course and request.

## 5. Screen specifications

### 5.1 Public landing / preview entry

Design the first screen around the product's evidence story, not a marketing template.

Headline: **Understand the connections. Verify the answers.**<br>
Supporting copy: Ask questions about documents, explore related concepts and trace answers back to their source pages.

Primary CTA: `Explore sample` (existing no-login preview). Secondary CTA: `Open reviewer workspace` (existing access-gated flow). Show a real saved product preview using existing sample data, with a quiet graph and one citation-linked answer. Label it `Prepared sample` prominently. No animated fake streaming, made-up testimonials, claims of guaranteed accuracy, fabricated live metrics or generic feature grid above the fold. Follow with a three-step explanation: add documents → explore evidence → follow connections. Explain that live availability may be limited; never promise unlimited processing.

### 5.2 Sample explorer and live workspace

Desktop composition (target ≥ 1280px; widths are flexible):

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│ ConceptGraph   / Computing Foundations             Prepared sample | Help  │
├────────────────┬──────────────────────────────┬─────────────────────────────┤
│ Course         │ Ask / Compare                │ Concept map        [fit]   │
│ Ask            │                              │  Filter · Search · Legend   │
│ Library        │ Question                     │                             │
│ Practice       │ Answer with inline [1] [2]    │   ○ ────── ● ────── ○      │
│                │ citations                    │           │                 │
│                │ Evidence excerpts            │           ○                 │
│                │                              │ Selected concept / relation │
│                │ [Query input              ↑] │ Source details / open page  │
│                │ [Vector | 1 hop | 2 hops]    │                             │
└────────────────┴──────────────────────────────┴─────────────────────────────┘
```

Use a flexible grid: 232px nav + minmax(440px, 1.15fr) reading pane + minmax(320px, 0.85fr) graph/inspector. At narrower widths use tabs instead of forcing three columns. Make panels independently scrollable where necessary; avoid scroll traps. A graph fullscreen mode and optional resizable divider may be implemented as frontend-only interactions; provide keyboard/button alternatives to resizing.

**Query composer:** primary field, visible course, retrieval-mode segmented selector and submit button. Multiline textarea grows to a bounded height. Enter submits only if consistent with existing behavior; Shift+Enter inserts a line break; respect IME composition. Disable duplicate submissions while pending. Explain mode differences in concise tooltips or inline help. Saved sample question selection must clearly distinguish prepared answers from live computation. Preserve existing request semantics; do not trigger extra AI requests on hover or mode changes.

**Answer:** keep main text at a readable 60–76 character measure; show headings, lists, code blocks and citations within the text. Render model content safely; never enable unsanitized HTML. Above the answer show actual result mode and fallback state only if provided. Show request status with plain labels, not ungrounded confidence percentages. Below the answer place evidence excerpts and existing diagnostics in an expandable region. Do not make an unsupported answer look like a successful generation.

**Refusal:** headline `Not enough evidence` with the actual reason if available, a short next step (e.g. inspect sources or upload a relevant document), and any returned evidence clearly distinguished from an answer. Don't manufacture citations or silently replace a refusal with a generic LLM answer.

### 5.3 Evidence inspector and source viewer

Make citations first-class interaction targets. Use numbered inline reference buttons such as `[1]`, with accessible names including document and page where known. Selecting a citation opens the evidence inspector or source viewer, scrolls to the corresponding passage where possible, and highlights the related graph element only if the API provides a reliable mapping.

Each source item: citation index, filename/title, page reference, excerpt, optional revision/section identifier if actually present, and a clear `View source` action. Never infer a revision date. Preserve exact page number conventions used by the backend. Do not fabricate bounding boxes: show page-level navigation if precise coordinates are unavailable. If a PDF cannot be loaded, retain the available citation text and show a retry/error message. Preserve access checks and private storage URLs; no public document proxy or third-party viewer.

### 5.4 Knowledge graph — the product's signature interaction

Keep Cytoscape.js and its existing data mapping. Render a stable, legible map, not a chaotic network wallpaper.

- Default: fit relevant graph on first load; center on selected concept when supplied. Maintain user pan/zoom across hover, selection and theme changes. Explicit Fit/Reset controls.
- Nodes: 28–40px normal, 42–48px selected where layout permits; label visibility based on zoom and selection. Selected node uses a strong outline and a subtle halo, not pulsing indefinitely. Preserve existing node categories if supplied.
- Edges: thin neutral default, arrowheads for direction, emphasize only the active neighborhood. Show exact existing relation labels when selected or sufficiently zoomed. Offer a readable legend.
- Relationship vocabulary: `PREREQUISITE_OF` → Prerequisite of; `PART_OF` → Part of; `EXPLAINS` → Explains; `RELATED_TO` → Related to; `CAUSES` → Causes; `APPLIES_TO` → Applies to. Confirm actual enum values and direction in the repo. Never reverse semantic direction to make layout prettier.
- Focus path: clicking a node selects it, highlights adjacent edges, dims unrelated elements without hiding them, and updates the inspector. Clicking background clears selection. Edge click shows relationship and source references if available. Do not equate graph membership with evidence for the current answer.
- Controls: search within loaded nodes, relation filters, zoom in/out, fit, reset, fullscreen. Distinguish local visual filters from backend retrieval modes. No fabricated path or unsupported graph expansion; reuse existing bounded retrieval.
- Accessibility: provide a synchronized keyboard-accessible concept list and relation list, with the same source-opening actions as the canvas. Don't make dragging or color perception essential.
- Empty states: distinguish not yet processed, partial graph, no validated graph, unavailable graph service and no matching filter results. Keep vector search available where the backend allows it.
- Performance: initialize Cytoscape once per view, batch style/element updates, preserve stable IDs, avoid expensive relayout on selection and respect existing graph limits. Prefer deterministic layout settings; no new graph libraries unless separately approved.

### 5.5 Course library and ingestion

Prefer a compact document table or list over large dashboard cards. Suggested columns: Document | Processing | Graph | Pages (if available) | Actions. Show real values only. Course header: title, document count if known, `Upload PDF` CTA. Drag/drop and file input share existing validation rules; show supported types and real limits.

Represent ingestion phases only when exposed by the backend: validation/deduplication, extraction (including OCR where applicable), indexing, graph extraction/validation, ready. Use indeterminate progress when percentages aren't available. Do not fake a step or percent, or announce completion solely because time elapsed.

Keep searchable status independent of graph status:

| Backend state (verify actual response) | User-facing treatment |
|---|---|
| READY + GRAPH_READY | Searchable · Graph ready |
| READY + GRAPH_PARTIAL | Searchable · Partial graph; explain remaining limitations |
| READY + READY_WITHOUT_GRAPH | Searchable · No graph; continue vector-only where supported |
| Processing | Show available stage and last update if returned |
| Failed | Show safe reason and existing retry action |
| Graph unavailable | Explain graph outage separately from document readiness |

Expose existing Continue Graph/retry/delete controls only in appropriate states. Destructive action requires confirmation and accurate consequences. Handle expired reviewer session, quota limits, duplicate upload and backend outage explicitly. No automatic retries beyond existing policy.

### 5.6 Retrieval comparison

Compare Vector only / One hop / Two hops for the same question and course. Require deliberate execution; communicate that comparison may trigger multiple live calls. Show actual mode used, elapsed retrieval time vs total latency if separately supplied, actual returned evidence and graph contributions. If fallback occurred, label it rather than pretending the requested mode ran successfully.

Prefer a compact three-column comparison on desktop and a stacked layout on mobile. Highlight differences in passages and source coverage, not a predetermined winner. Do not invent relevance, quality or accuracy scores. Any benchmark display must identify its fixture, date, metric definition and limitations; never promote a small synthetic benchmark into production accuracy.

### 5.7 Practice and diagnostics

Use existing practice generation/selection behavior; present question, reveal answer if supported, and cited evidence. No fake streaks, mastery scores or progress history. Keep diagnostics collapsed by default, showing available stages, provider outcomes, fallback and timings only to users authorized to see them. Do not expose secrets, internal traces, document content or provider credentials through debug UI.

## 6. Component behavior and interaction language

| Component | Behavior |
|---|---|
| Buttons | Primary solid accent, secondary border, tertiary ghost; pressed state; focus ring; loading preserves width |
| Tabs/segmented controls | Clear selection, arrow-key support via existing accessible primitives, no auto-submission |
| Tooltips | Supplement labels, never hide essential instructions; focus and hover; dismiss on Escape |
| Dialogs/drawers | Trap focus, clear title and action, Escape where safe, restore focus to trigger |
| Toasts | Brief feedback for completed actions; persistent inline errors for failures that need action |
| Skeletons | Match actual component geometry; avoid full-screen shimmer and fake answer text |
| Status badges | Icon + text + semantic tint; do not use color alone |
| Code block | Existing highlighting if available, horizontal scroll, copy action with feedback |

Motion tokens: hover/focus 100–140ms; state change 150–180ms; drawer 200–240ms; graph camera 220–320ms only when requested. Use ease-out for entering and quick ease-in for exiting. Prefer opacity and transform; no layout-bouncing animations, mouse-follow effects or continuously animated backgrounds. With `prefers-reduced-motion: reduce`, eliminate animated graph camera, smooth scrolling and unnecessary transitions. Feedback must remain understandable without animation.

## 7. Responsive and accessibility requirements

- ≥1440px: full three-pane workspace with generous reading width.
- 1024–1439px: compact sidebar; graph pane can collapse into a tab if needed to preserve reading width.
- 768–1023px: drawer navigation; one main panel with Ask / Graph / Sources tabs.
- <768px: single column; graph opens as a dedicated accessible view; sticky composer respects keyboard and safe-area insets. No forced horizontal page scrolling.
- Check at 375, 390, 768, 1024, 1280 and 1440px. Check 200% zoom and long filenames, long questions and long graph labels.
- Target WCAG 2.2 AA: 4.5:1 normal text, 3:1 large text and required UI indicators; verify computed states. Use semantic headings, meaningful labels, keyboard navigation, visible focus, accessible live announcements and touch targets. Do not communicate graph or status meaning solely through color.
- Error messages must be useful, truthful, nontechnical where possible, and not disclose secrets. Respect user theme, reduced motion and browser zoom.

## 8. Implementation protocol for Claude

Apply available **approved** skills in the following sequence. These are capability categories, not assertions that particular custom skills are installed. Use their instruction-only guidance if available; otherwise follow the rules in this file. No third-party services, MCP, paid design assets, external fonts, analytics, remote screenshot uploads or account integrations. Use only authorized local tools and existing dependencies. Do not use TAP data or shared organizational resources without explicit permission; work on ConceptGraph only in an authorized environment.

1. **Product engineering + frontend architecture:** inspect `src/`, routes, `package.json`, existing styles, Cytoscape wrapper, API client, data types, tests and README. Inventory current functionality, screenshots if local browser access is authorized, and reusable components. Identify missing APIs before proposing interactions.
2. **Design-system + frontend-design:** evaluate and select the non-green palette as specified in section 3; implement semantic tokens, typography, shell, navigation and shared states. Reuse existing primitives. Keep CSS scoped and replace hard-coded style values incrementally.
3. **Dashboard + premium UI + interaction design:** redesign saved sample and live workspace, then graph and source inspector. Use real existing fixtures for local preview. No fake backend results.
4. **RAG/GraphRAG + database/API engineering:** inspect response contracts to ensure UI labels correctly reflect retrieval mode, citation references, refusal and job states. Do not modify backend behavior without a separate approved task.
5. **Accessibility + web app testing + debugging:** verify key user flows, responsive layouts, keyboard interaction, loading/error states and regressions. Use local deterministic fixtures instead of repeated quota-consuming requests. If browser access is unavailable, state that visual QA remains unverified.
6. **Code review + security + documentation:** inspect changes for accidental access-control regressions, XSS, data exposure, stale responses, extra requests and unnecessary dependencies. Run existing build, typecheck, lint and test scripts if present. Record exact results and limitations.

### Implementation order

P0: route/API inventory, tokens, sample/live distinction, shell, query/citations, ingestion states.<br>
P1: graph selection/inspector, graph accessibility, source viewer, responsive layout, existing compare flow.<br>
P2: landing polish, motion, diagnostics, practice and remaining empty/error states.<br>
P3 (optional, separate approval): new features requiring dependencies or backend changes.

Do not deploy, push, alter credentials, change organization settings, add paid services or install new packages automatically. Preserve authentication, rate limits, retrieval bounds, provider fallback, evidence gating, and document retention behavior. Do not rewrite the backend or replace Cytoscape. Review diffs; avoid unrelated refactors.

### Definition of done

- Existing public prepared samples, live reviewer access and course switching remain functional; no private data crosses courses or sessions.
- Citation opens the correct permitted source page; unavailable evidence and refusals remain truthful.
- Graph selection, relation inspection, fit, filter and accessible list operate on real returned data; graph partial/unavailable states are distinguishable.
- Existing upload, retry, delete and comparison actions preserve authorization and API behavior; no new automatic provider calls.
- All specified viewports work; keyboard, focus, contrast and reduced motion checked; no overflow or major layout shifts.
- Existing build/test scripts pass or failures are reported with exact commands and reasons; include before/after screenshots only if actually captured.
- Deliver a change summary, affected files, verified flows, deferred features, test results and remaining known limitations.

## 9. Anti-patterns (hard no)

Generic purple gradients, excessive pills and cards, oversized dashboard titles, shiny glass panels, rainbow graph edges with no meaning, decorative statistics, fake confidence percentages, anonymous chatbot clone, unlabelled icon controls, missing evidence states, fake typing delays, noisy graph relayout, invented routes or API fields, paid components, unreviewed scripts, unauthorized integrations, and inaccessible drag-only interactions.

## 10. Sources and limitations

- [ConceptGraph public repository / README](https://github.com/Ninjax26/conceptgraph-portfolio) — feature and architecture baseline.
- [Public ConceptGraph frontend](https://conceptgraph-frontend.onrender.com/) — implementation target referenced by the repository; verify exact existing routes locally.
- [Refero Styles — popular](https://styles.refero.design/?sort=popular) and the four individual style pages linked in section 2.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — accessibility target.

This is a proposed design specification based on the public README and Refero style descriptions, not a live visual audit. The source folder could not be inspected during authoring; verify actual component names, enums, endpoints, existing dependencies and screenshots before coding. No Claude plugins were executed or installed. The proposed token structure, composition, screen details and motion are original design decisions, not measurements of the existing app. No production changes have been made.
