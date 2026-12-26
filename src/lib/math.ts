/**
 * Show LaTeX from a generated answer as readable text.
 *
 * Without this, Markdown treats the underscores in formulas as italics and
 * leaves commands such as \frac visible. This is a small converter for the
 * notation course answers use, not a typesetter; unknown commands lose their
 * backslash and nothing is dropped.
 */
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
const COMMAND = /\\(?:text|mathrm|mathbf|operatorname|frac|sqrt|left|right|cdot|times|sum|begin)\b/;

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

const inline = (latex: string): string => `\`${readableMath(latex).replace(/`/g, "'")}\``;

/** Prepare answer Markdown: formulas become readable code spans; code is left alone. */
export function formatMath(markdown: string): string {
  return markdown.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((part, index) => {
    if (index % 2) return part;
    // Hide finished formulas while the rest of each line is examined.
    const done: string[] = [];
    const keep = (value: string) => `\u0000${done.push(value) - 1}\u0000`;
    return part
      .replace(/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]/g, (match, a?: string, b?: string) => (
        // Quoted text escapes its own brackets: "\[9\]" is a reference, not a formula.
        b !== undefined && !/\\[A-Za-z]|[\^_=]/.test(b.replace(/\\[^A-Za-z\s]/g, "")) ? match : `\n\n${keep(inline(a ?? b ?? ""))}\n\n`))
      .replace(/\\\((.+?)\\\)/g, (_match, value: string) => keep(inline(value)))
      // A dollar sign is usually money, so require formula characters.
      .replace(/\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (match, value: string) => (/[\\^_=]|^[A-Za-z]$/.test(value) ? keep(inline(value)) : match))
      .split("\n").map((line) => {
        if (!COMMAND.test(line)) return line;
        // Undelimited LaTeX. Leave citations and list markers, convert the rest as text.
        return line.replace(/^(\s*(?:[-*]|\d+\.)\s+)?(.*)$/, (_match, marker: string | undefined, body: string) =>
          (marker ?? "") + body.split(/(\*\*[^*]+\*\*|\[Source[^\]]*\])/).map((piece, at) =>
            (at % 2 || !/[\\_^]/.test(piece) ? piece : piece.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_all, lead: string, core: string, tail: string) =>
              lead + readableMath(core).replace(/([_*])/g, "\\$1") + tail))).join(""));
      }).join("\n")
      .replace(/\u0000(\d+)\u0000/g, (_match, key: string) => done[Number(key)]);
  }).join("");
}
