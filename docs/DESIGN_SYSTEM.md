# ConceptGraph design system — "Ink & Highlighter"

Implements [DESIGN.md](../DESIGN.md) v1.1. Tokens live in `src/index.css` (as RGB channels) and are mapped to Tailwind in `tailwind.config.ts`. Use the semantic Tailwind names (`bg-surface`, `text-ink-muted`, `border-line`, `bg-accent`…); never hard-code colors in components.

## Direction and rationale

A research desk, not an AI chat clone: warm archival paper, iron-gall ink text, a single **lapis-ink** accent for action and selection, and a **saffron highlighter** reserved for cited evidence. Display headings on public pages use a book serif; the workspace stays in a compact sans.

Four non-green directions were compared before choosing (inspiration from Refero styles: Perplexity, Linear, Steep, Monad, Mercury, General Intelligence Company):

| Direction | Accent on paper | Verdict |
| --- | --- | --- |
| Vermilion marginalia | 5.0:1 | Distinctive, but clashes with danger red and reads as a generic "clay" brand |
| Claret library | 7.5:1 | Premium, but also collides with danger semantics on selected graph nodes |
| Indigo-violet ink | 7.1:1 | Drifts toward the generic blue-purple AI palette the brief rules out |
| **Lapis ink + saffron highlighter** | **8.4:1** | Highest legibility, no collision with success/warning/danger, clearest graph selection. The highlighter gives it a distinctive identity tied to evidence |

The previous evergreen/teal theme is gone. Green appears only as the semantic success color.

## Color tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--canvas` | `#F5F3EE` | `#111214` | App background |
| `--surface` | `#FFFEFB` | `#18191C` | Panels, cards, graph canvas |
| `--surface-muted` | `#EEEBE4` | `#1F2024` | Secondary fills, segmented track |
| `--surface-hover` | `#E7E3DA` | `#272930` | Hover and current nav rows |
| `--border` | `#E2DDD3` | `#2E3037` | Non-essential dividers |
| `--border-control` | `#9A9284` | `#666A73` | Control outlines (3:1 on surface) |
| `--text` | `#1B1A17` | `#ECEAE4` | Main text |
| `--text-secondary` | `#4A463F` | `#BDB9B0` | Secondary text |
| `--text-muted` | `#6B655B` | `#959189` | Metadata (≥4.8:1 everywhere) |
| `--accent` | `#2B3D9B` | `#A3B3FF` | Primary action, selection, citations |
| `--accent-foreground` | `#FFFFFF` | `#10163F` | Text on accent |
| `--accent-soft` | `#E7EAF6` | `#232B57` | Selected rows, citation markers |
| `--focus` | `#2B3D9B` | `#A3B3FF` | Focus rings |
| `--success` | `#2E6E47` | `#7CCB97` | Completed states only |
| `--warning` | `#875400` | `#E7B75A` | Partial / attention |
| `--danger` | `#B42318` | `#FF8A80` | Errors, destructive actions |
| `--info` | `#365F7D` | `#8DB8D8` | In-progress, informational |
| `--highlight` | `#F6E3A1` | `#4D3F14` | **Evidence only**: active cited passage, search matches, landing headline mark |
| `--graph-edge` | `#8F887B` | `#6E6B64` | Default relationships (3:1 on surface) |

Each semantic color has a `-soft` tint for badge and banner backgrounds. All text and state pairs were checked for WCAG 2.2 AA in both themes (body text 15.6:1; accent 8.4:1 light, 9.3:1 dark). A rendered-page audit during development found no contrast, naming, labelling or duplicate-ID failures across 18 page and theme states.

## Typography

| Role | Spec |
| --- | --- |
| Landing / public display | Serif stack (`Iowan Old Style`, Palatino, Charter, Georgia), 40–60px, weight 500, −0.02em |
| Workspace title | 26–28px / 1.2, 600, −0.02em |
| Section heading | 15–18px, 600 |
| Reading answer | 16px / 1.7, max 68ch |
| UI body | 14px / 1.5 |
| Toolbar | 13px / 1.4, 500 |
| Metadata | 12px / 1.5 |
| Technical | `ui-monospace` for page refs, IDs, timings, citation numbers; tabular numerals for metrics |

No external font requests. Eyebrows are 11px monospace uppercase with tracking; use them sparingly.

## Geometry and elevation

4px base; spacing 4/8/12/16/20/24/32/40/48/64/96. Radii: 6px small, 8px buttons and controls, 12px panels, 14px composer; pills only for status, filters and citations. 1px borders. Solid surfaces; a shadow only on floating overlays (`shadow-overlay`) and a hairline lift on the active segment. No gradients, glass or glows. The dotted `graph-field` background is reserved for map surfaces.

## Components (in `src/index.css` and `src/components/ui/primitives.tsx`)

- `btn-primary` / `btn-ink` / `btn-secondary` / `btn-ghost` / `btn-danger`, sizes `btn-sm` / `btn-lg`, `icon-btn` (always with `aria-label`, plus a `tooltip` via `data-tip`).
- `field`, `label`, `eyebrow`, `panel`.
- `StatusBadge` (icon + text + tint; never color alone).
- `Segmented` (radiogroup, arrow keys, no auto-submit), `Tabs` (tablist, arrow keys).
- `Dialog` (native `<dialog>`: focus is trapped, Escape closes where safe, and focus returns to the trigger).
- `EmptyState`, `Spinner`, `IndeterminateBar` (used when no percentage is available; never fake progress).
- `.citation` markers and the `CitationMarker` preview (fixed-positioned, flips near edges), `SourceCard`, `AnswerBody` (safe Markdown; `[Source N]` labels become citations only when N matches a returned source).

## Accounts

- **Sign-in** (`src/components/account/SignInScreen.tsx`): a lapis panel beside the form on wide screens, form only below 1024px. States: checking, signed out, opening Google, cancelled, failed, session ended, and signed in with the server unreachable.
- **`google-btn`** uses Google's own colors, logo and wording. It is the one deliberate exception to token-only color.
- **`UsageMeter`** shows an allowance as text plus a bar. The bar turns `warning` from 80%. Limits come from the API; never hard-code them.
- Say why something is blocked before the person tries it, and when it frees up, in their local time.
- Describe privacy exactly: other users cannot open the library, the developer runs the servers, and AI providers process the text.

## Knowledge graph

Cytoscape, initialised once per view and restyled from tokens on theme change, preserving pan and zoom.

- **Nodes:** 30px circles with labels below; 44px with an accent outline and soft halo when selected.
- **Retrieval role:** query match is filled accent, one hop is a soft fill with accent outline, two hops is a dashed outline. Each pattern is distinct without color.
- **Edges:** neutral and thin. The relationship type is encoded by arrowhead shape and line style, not hue: Prerequisite of ▶, Part of ◆, Explains ›, Causes ▶|, Applies to ■, Related to dashed. Labels appear when zoomed in or when the edge is active.
- **Focus path:** selecting a node keeps its neighborhood and its two-step prerequisite chain; everything else dims to 22% opacity rather than disappearing.
- **Layout and framing:** layouts are deterministic (seeded positions). Zoom is clamped to 0.8–1.1; a large map is framed on the question-matched concepts.
- **Controls:** search, view-only relation filters, zoom, fit, reset and fullscreen, plus a synchronized **List** view for keyboard and screen-reader users.

## Motion

Hover and focus 100–140ms; state changes 150–180ms; dialogs and drawers about 200ms; graph camera about 260ms, and only on request. Ease-out entering. One-time highlighter stroke on the landing headline. Under `prefers-reduced-motion: reduce`, transitions and animations are effectively removed and graph camera moves are instant.

## Responsive

≥1440px: full sidebar (collapsible). 1280–1439px: 64px icon rail with three panes. 1024–1279px: rail with Answer / Concept map / Sources tabs. Below 1024px: drawer navigation and tabs, with a sticky composer that respects safe-area insets. Verified at 375, 390, 768, 1024, 1280 and 1440px, and at 200% zoom, with no horizontal overflow.
