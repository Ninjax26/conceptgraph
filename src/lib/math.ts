/**
 * Find the formulas in a generated answer and hand them to the typesetter.
 *
 * Markdown would treat their underscores as italics, so each formula travels
 * through it as a marked code span that `Formula` draws. readableMath is the
 * plain-text version, used for formulas the typesetter cannot read: unknown
 * commands lose their backslash and nothing is dropped.
 */
import { parseLatex } from "./latex";

const SYMBOLS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", eta: "η", theta: "θ", lambda: "λ", mu: "μ", nu: "ν",
  pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω", Delta: "Δ", Sigma: "Σ", Omega: "Ω",
  Theta: "Θ", Lambda: "Λ", Phi: "Φ", Pi: "Π", Gamma: "Γ", cdot: "·", times: "×", div: "÷", pm: "±", leq: "≤", le: "≤", geq: "≥", ge: "≥",
  neq: "≠", ne: "≠", approx: "≈", sim: "~", infty: "∞", sum: "Σ", prod: "Π", int: "∫", partial: "∂", nabla: "∇", in: "∈", notin: "∉",
  subset: "⊂", cup: "∪", cap: "∩", forall: "∀", exists: "∃", to: "→", rightarrow: "→", leftarrow: "←", Rightarrow: "⇒", ldots: "…",
  dots: "…", cdots: "…", top: "⊤", ell: "ℓ", mid: "|", quad: " ", qquad: " ", odot: "⊙", oplus: "⊕", propto: "∝", rightleftharpoons: "⇌",
};
const SUB: Record<string, string> = Object.fromEntries([..."0123456789+-=()aeijnoprstuvx"].map((key, i) => [key, [..."₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑᵢⱼₙₒₚᵣₛₜᵤᵥₓ"][i]]));
const SUPER: Record<string, string> = Object.fromEntries([..."0123456789+-=()inTOQKV"].map((key, i) => [key, [..."⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁱⁿᵀᴼQᴷⱽ"][i]]));
delete SUPER.Q;

const WRAPPERS = /\\(?:text|textbf|textit|mathrm|mathbf|mathit|mathbb|mathcal|mathsf|boldsymbol|operatorname\*?|mbox|vec|hat|bar|tilde|overline)\s*\{([^{}]*)\}/g;

function script(value: string, map: Record<string, string>, mark: string): string {
  const compact = value.trim();
  if (compact && [...compact].every((character) => map[character])) return [...compact].map((character) => map[character]).join("");
  return compact.length === 1 ? mark + compact : `${mark}(${compact})`;
}

const group = (value: string): string => (/^[\p{L}\p{N}₀-₉⁰-⁹]+$/u.test(value.trim()) ? value.trim() : `(${value.trim()})`);

export function readableMath(latex: string): string {
  let text = latex.replace(/\\(?:left|right|[bB]igg?[lr]?)\b\s*\.?/g, "").replace(/\\(?:begin|end)\{[^}]*\}/g, " ").replace(/\\\\/g, "; ").replace(/(?<!\\)&/g, "");
  // Inner groups first, so nesting unwinds; the bound stops malformed input.
  for (let pass = 0; pass < 8; pass += 1) {
    const before = text;
    text = text.replace(WRAPPERS, "$1")
      .replace(/([_^])\{([^{}]*)\}/g, (_match, mark: string, value: string) => script(value, mark === "_" ? SUB : SUPER, mark))
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_match, value: string) => `√${group(value)}`)
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_match, top: string, bottom: string) => `${group(top)}/${group(bottom)}`);
    if (text === before) break;
  }
  return text
    .replace(/([_^])([A-Za-z0-9])/g, (_match, mark: string, value: string) => script(value, mark === "_" ? SUB : SUPER, mark))
    .replace(/\\([A-Za-z]+)/g, (_match, name: string) => SYMBOLS[name] ?? name)
    .replace(/\\[,;:! ]/g, " ").replace(/\\([{}%$#_|])/g, "$1").replace(/[ \t\n]+/g, " ").trim();
}


// Private-use characters, which neither Markdown nor an answer uses.
const INLINE = "\uE000", DISPLAY = "\uE001", BAR = "\uE002";

const mark = (latex: string, display = false): string =>
  `\`${display ? DISPLAY : INLINE}${latex.trim().replace(/\s+/g, " ").replace(/`/g, "'").replace(/\|/g, BAR)}\``;

/** The formula inside a code span made by formatMath, or null for ordinary code. */
export function markedFormula(code: string): { latex: string; display: boolean } | null {
  return code[0] === INLINE || code[0] === DISPLAY ? { latex: code.slice(1).split(BAR).join("|"), display: code[0] === DISPLAY } : null;
}

const COMMAND = /(?<![:\\])\\(?:text|math(?:rm|bf|bb|cal|sf)|operatorname|[dt]?frac|sqrt|left|right|cdot|times|sum|prod|int|lim|log|exp|max|min|begin|partial|nabla|infty|leq|geq|neq|approx|hat|bar|vec|tilde|alpha|beta|gamma|delta|epsilon|eta|theta|lambda|mu|pi|rho|sigma|tau|phi|omega|Delta|Sigma|Omega)(?![A-Za-z])/;
// A single letter or number with a raised or lowered part, as in x^2, d_k or 10^-9.
const SCRIPTED = /(?<![A-Za-z0-9_\\])(?:(?:\d*[A-Za-z]{1,2}|\d+|[A-Za-z]?\))\^(?:\{|-?\d+|[A-Za-z](?![A-Za-z]))|\d*[A-Za-z]_(?:\{|[A-Za-z0-9](?![A-Za-z0-9_])))/;
const ARTICLES = /^[aAI]$/;

/** Split on spaces that are outside braces, keeping the spaces. */
function words(text: string): string[] {
  const out = [""];
  let depth = 0;
  for (const character of text) {
    if (character === "{") depth += 1; else if (character === "}") depth = Math.max(0, depth - 1);
    if (/\s/.test(character) && !depth) out.push(character, ""); else out[out.length - 1] += character;
  }
  return out;
}

/** Turn formulas written without $ signs into marked ones; null when one of them cannot be read. */
function bareFormulas(text: string): string | null {
  const parts = words(text);
  const strong = (part: string) => COMMAND.test(part) || SCRIPTED.test(part) || /[A-Za-z)}][_^]\{?[A-Za-z0-9]/.test(part) && COMMAND.test(text);
  // Single letters, numbers and operators can belong to a neighbouring formula; words cannot.
  const weak = (part: string) => part !== "" && !/[A-Za-z]{2}|\u0000|\*\*/.test(part) && !/^[-–—]$/.test(part) || /^[-]$/.test(part);
  let out = "";
  let from = 0;
  for (let at = 0; at < parts.length; at += 2) {
    if (!strong(parts[at])) continue;
    let start = at;
    let end = at;
    while (start - 2 >= from && (weak(parts[start - 2]) || strong(parts[start - 2])) && !/[.;:!?]$/.test(parts[start - 2])) start -= 2;
    while (end + 2 < parts.length && !/[.;:!?]$/.test(parts[end]) && (weak(parts[end + 2]) || strong(parts[end + 2]))) end += 2;
    // "MultiHead = ..." starts with its name.
    if (/^(?:=|\\approx|\\leq?|\\geq?)$/.test(parts[start]) && start - 2 >= from && /^[A-Za-z]+(?:\([^()]*\))?$/.test(parts[start - 2])) start -= 2;
    while (start < at && (ARTICLES.test(parts[start]) || /^[-,(]$/.test(parts[start]))) start += 2;
    while (end > at && (ARTICLES.test(parts[end]) || /^[-,(=]$/.test(parts[end]))) end -= 2;
    let core = parts.slice(start, end + 1).join("");
    let lead = "";
    const tail = /(?<!\\)[.,;:!?]+$/.exec(core)?.[0] ?? "";
    core = core.slice(0, core.length - tail.length);
    let rest = tail;
    const count = (mark: string) => core.split(mark).length - 1;
    if (/^\([^()]*\)$/.test(core)) { lead = "("; rest = `)${rest}`; core = core.slice(1, -1); }
    while (count("(") > count(")") && core[0] === "(") { lead += "("; core = core.slice(1); }
    while (count(")") > count("(") && core.endsWith(")")) { rest = `)${rest}`; core = core.slice(0, -1); }
    // Typed by hand, 10^-9 and x^12 mean the whole number.
    core = core.replace(/\^(-?\d{2,}|-\d)/g, "^{$1}");
    if (!parseLatex(core)) return null;
    out += parts.slice(from, start).join("") + lead + mark(core) + rest;
    from = end + 1;
    at = end;
  }
  return out + parts.slice(from).join("");
}

function bareLine(line: string): string {
  const latex = COMMAND.test(line);
  if (!latex && !SCRIPTED.test(line)) return line;
  const marker = /^\s*(?:(?:[-*+]|\d+[.)]|#{1,6}|>)\s+)*/.exec(line)?.[0] ?? "";
  const separators = /^\s*\|/.test(line) ? /(\*\*|\[Source[^\]]*\]|\[[^\]]*\]\([^)]*\)|https?:\/\/\S+|(?<!\\)\|)/ : /(\*\*|\[Source[^\]]*\]|\[[^\]]*\]\([^)]*\)|https?:\/\/\S+)/;
  return marker + line.slice(marker.length).split(separators).map((piece, at) => {
    if (at % 2 || !/[\\_^]/.test(piece)) return piece;
    const found = bareFormulas(piece);
    if (found !== null) return found;
    if (!latex) return piece;
    return piece.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_all, lead: string, core: string, tail: string) => lead + readableMath(core).replace(/([_*])/g, "\\$1") + tail);
  }).join("");
}

/** Prepare answer Markdown: formulas become marked code spans; code is left alone. */
export function formatMath(markdown: string): string {
  return markdown.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((part, index) => {
    if (index % 2) return part;
    // Hide finished formulas while the rest of each line is examined.
    const done: string[] = [];
    const keep = (value: string) => `\u0000${done.push(value) - 1}\u0000`;
    return part
      // A displayed formula takes its citations with it and has a line to itself.
      .replace(/(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])([ \t]*(?:\[Source[^\]\n]*\][ \t]*)*[.,;]?)/g, (match: string, a: string | undefined, b: string | undefined, cited: string, at: number, whole: string) => {
        // Quoted text escapes its own brackets: "\[9\]" is a reference, not a formula.
        if (b !== undefined && !/\\[A-Za-z]|[\^_=]/.test(b.replace(/\\[^A-Za-z\s]/g, ""))) return match;
        const before = whole.slice(0, at);
        const line = before.slice(before.lastIndexOf("\n") + 1);
        const formula = keep(mark(a ?? b ?? "", true)) + (/\S/.test(cited) ? ` ${cited.trim()}` : "");
        if (/^\s*[|#]/.test(line)) return formula + (/\s$/.test(cited) ? " " : "");
        const first = /(?:^|\n)[ \t]*(?:\n[ \t]*)?(?:(?:[-*+]|\d+[.)]|>)[ \t]+)*$/.exec(before);
        const opens = first !== null && (/\n[ \t]*\n|[-*+.)>][ \t]+$/.test(first[0]) || first.index === 0);
        const after = whole.slice(at + match.length);
        const closes = /^[ \t]*(?:$|\n[ \t]*(?:$|\n|[-*+#>|`]|\d+[.)]))/.test(after);
        return (opens ? "" : "\\\n") + formula + (closes ? "" : /^[ \t]*\n/.test(after) ? "\\" : "\\\n");
      })
      .replace(/\\\((.+?)\\\)/g, (_match, value: string) => keep(mark(value)))
      // A dollar sign is usually money, so require formula characters.
      .replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (match, value: string) => ((/[\\^_=]/.test(value) || /^[^A-Za-z]*(?:[A-Za-z](?![A-Za-z])[^A-Za-z]*)+$/.test(value)) ? keep(mark(value)) : match))
      .split("\n").map(bareLine).join("\n")
      .replace(/\u0000(\d+)\u0000/g, (_match, key: string) => done[Number(key)]);
  }).join("");
}
