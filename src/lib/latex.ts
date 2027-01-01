/**
 * Read LaTeX into a small tree of MathML elements, which browsers typeset
 * themselves. It covers the notation course answers use. Anything it does not
 * know makes it return null, so the caller can show readable text instead of a
 * formula with a piece missing.
 */
export interface MathNode { tag: string; attrs?: Record<string, string>; children?: MathNode[]; text?: string }

const LETTERS: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ϵ", varepsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", vartheta: "ϑ", iota: "ι", kappa: "κ",
  lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", varpi: "ϖ", rho: "ρ", varrho: "ϱ", sigma: "σ", varsigma: "ς", tau: "τ", upsilon: "υ", phi: "ϕ", varphi: "φ",
  chi: "χ", psi: "ψ", omega: "ω",
};
const UPRIGHT: Record<string, string> = {
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Upsilon: "Υ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  infty: "∞", partial: "∂", nabla: "∇", hbar: "ℏ", ell: "ℓ", Re: "ℜ", Im: "ℑ", aleph: "ℵ", emptyset: "∅", varnothing: "∅", top: "⊤", bot: "⊥", angle: "∠",
  triangle: "△", degree: "°", prime: "′", dots: "…", ldots: "…", cdots: "⋯", vdots: "⋮", ddots: "⋱", dotsc: "…", dotsb: "⋯", checkmark: "✓", "|": "‖", Vert: "‖", vert: "|",
  "%": "%", "#": "#", $: "$", "&": "&", _: "_", "{": "{", "}": "}", lbrace: "{", rbrace: "}",
};
const OPERATORS: Record<string, string> = {
  cdot: "⋅", times: "×", div: "÷", pm: "±", mp: "∓", ast: "∗", star: "⋆", circ: "∘", bullet: "∙", odot: "⊙", oplus: "⊕", otimes: "⊗", ominus: "⊖",
  leq: "≤", le: "≤", geq: "≥", ge: "≥", neq: "≠", ne: "≠", lt: "<", gt: ">", ll: "≪", gg: "≫", approx: "≈", sim: "∼", simeq: "≃", cong: "≅", equiv: "≡", propto: "∝", doteq: "≐",
  in: "∈", notin: "∉", ni: "∋", subset: "⊂", subseteq: "⊆", supset: "⊃", supseteq: "⊇", cup: "∪", cap: "∩", setminus: "∖", land: "∧", wedge: "∧", lor: "∨", vee: "∨",
  neg: "¬", lnot: "¬", forall: "∀", exists: "∃", nexists: "∄", to: "→", rightarrow: "→", leftarrow: "←", gets: "←", leftrightarrow: "↔", Rightarrow: "⇒", Leftarrow: "⇐",
  Leftrightarrow: "⇔", implies: "⟹", iff: "⟺", mapsto: "↦", longrightarrow: "⟶", longleftarrow: "⟵", uparrow: "↑", downarrow: "↓", rightleftharpoons: "⇌", leadsto: "⇝",
  perp: "⟂", parallel: "∥", mid: "∣", therefore: "∴", because: "∵", vdash: "⊢", models: "⊨", prec: "≺", succ: "≻", colon: ":", triangleq: "≜", coloneqq: "≔", bowtie: "⋈", ltimes: "⋉", rtimes: "⋊",
};
const LARGE: Record<string, string> = { sum: "∑", prod: "∏", coprod: "∐", bigcup: "⋃", bigcap: "⋂", bigoplus: "⨁", bigotimes: "⨂", bigvee: "⋁", bigwedge: "⋀" };
const INTEGRALS: Record<string, string> = { int: "∫", iint: "∬", iiint: "∭", oint: "∮" };
// true: what follows an underscore goes below, as in lim and max.
const FUNCTIONS: Record<string, boolean> = {
  log: false, ln: false, lg: false, exp: false, sin: false, cos: false, tan: false, cot: false, sec: false, csc: false, arcsin: false, arccos: false, arctan: false,
  sinh: false, cosh: false, tanh: false, dim: false, ker: false, deg: false, hom: false, arg: false, det: true, gcd: true, lim: true, max: true, min: true, sup: true, inf: true, Pr: true,
  limsup: true, liminf: true, argmax: true, argmin: true,
};
const ACCENTS: Record<string, [string, boolean]> = {
  hat: ["^", false], widehat: ["\u0302", true], bar: ["¯", false], overline: ["‾", true], tilde: ["~", false], widetilde: ["\u0303", true], vec: ["→", false], overrightarrow: ["→", true],
  dot: ["˙", false], ddot: ["¨", false], check: ["ˇ", false], breve: ["˘", false], overbrace: ["⏞", true],
};
const UNDER: Record<string, string> = { underline: "_", underbrace: "⏟" };
const DELIMITERS: Record<string, string> = {
  "(": "(", ")": ")", "[": "[", "]": "]", "|": "|", "/": "/", "<": "⟨", ">": "⟩", ".": "", "\\{": "{", "\\}": "}", "\\|": "‖", "\\lbrace": "{", "\\rbrace": "}", "\\vert": "|", "\\Vert": "‖",
  "\\lvert": "|", "\\rvert": "|", "\\lVert": "‖", "\\rVert": "‖", "\\langle": "⟨", "\\rangle": "⟩", "\\lfloor": "⌊", "\\rfloor": "⌋", "\\lceil": "⌈", "\\rceil": "⌉", "\\backslash": "\\",
};
const SPACES: Record<string, string> = { ",": "0.17em", ":": "0.22em", ">": "0.22em", ";": "0.28em", "!": "-0.17em", " ": "0.25em", quad: "1em", qquad: "2em", thinspace: "0.17em", enspace: "0.5em" };
const IGNORED = new Set(["limits", "nolimits", "displaystyle", "textstyle", "scriptstyle", "nonumber", "notag", "hline", "relax", "strut"]);
const PLAIN_TEXT = new Set(["text", "textrm", "textnormal", "mbox", "textsf", "texttt", "textit", "textbf"]);
const STYLES: Record<string, Style> = {
  mathrm: "upright", mathsf: "upright", mathtt: "upright", rm: "upright", operatorname: "upright", "operatorname*": "upright", mathit: "italic", mathbf: "bold", bm: "bold", boldsymbol: "bold",
  mathbb: "double", mathcal: "script", mathscr: "script", mathfrak: "fraktur", mathnormal: "italic",
};
const ENVIRONMENTS: Record<string, [string, string]> = {
  matrix: ["", ""], smallmatrix: ["", ""], pmatrix: ["(", ")"], bmatrix: ["[", "]"], Bmatrix: ["{", "}"], vmatrix: ["|", "|"], Vmatrix: ["‖", "‖"], array: ["", ""], cases: ["{", ""],
  aligned: ["", ""], align: ["", ""], "align*": ["", ""], alignedat: ["", ""], split: ["", ""], gathered: ["", ""], gather: ["", ""], "gather*": ["", ""], equation: ["", ""], "equation*": ["", ""], eqnarray: ["", ""], "eqnarray*": ["", ""],
};
type Style = "italic" | "upright" | "bold" | "double" | "script" | "fraktur";

// Letters that have their own, older code points.
const EXCEPTIONS: Record<string, string> = {
  "double:C": "ℂ", "double:H": "ℍ", "double:N": "ℕ", "double:P": "ℙ", "double:Q": "ℚ", "double:R": "ℝ", "double:Z": "ℤ",
  "script:B": "ℬ", "script:E": "ℰ", "script:F": "ℱ", "script:H": "ℋ", "script:I": "ℐ", "script:L": "ℒ", "script:M": "ℳ", "script:R": "ℛ", "script:e": "ℯ", "script:g": "ℊ", "script:o": "ℴ",
  "fraktur:C": "ℭ", "fraktur:H": "ℌ", "fraktur:I": "ℑ", "fraktur:R": "ℜ", "fraktur:Z": "ℨ",
};
const BASES: Partial<Record<Style, [number, number, number?]>> = {
  bold: [0x1d400, 0x1d41a, 0x1d7ce], double: [0x1d538, 0x1d552, 0x1d7d8], script: [0x1d49c, 0x1d4b6], fraktur: [0x1d504, 0x1d51e],
};

function styled(character: string, style: Style): string {
  const bases = BASES[style];
  if (!bases) return character;
  const exception = EXCEPTIONS[`${style}:${character}`];
  if (exception) return exception;
  const code = character.charCodeAt(0);
  if (/[A-Z]/.test(character)) return String.fromCodePoint(bases[0] + code - 65);
  if (/[a-z]/.test(character)) return String.fromCodePoint(bases[1] + code - 97);
  if (/\d/.test(character) && bases[2]) return String.fromCodePoint(bases[2] + code - 48);
  if (style === "bold") {
    if (/[Α-Ω]/.test(character)) return String.fromCodePoint(0x1d6a8 + code - 0x391);
    if (/[α-ω]/.test(character)) return String.fromCodePoint(0x1d6c2 + code - 0x3b1);
  }
  return character;
}

const el = (tag: string, children: MathNode[], attrs?: Record<string, string>): MathNode => ({ tag, children, attrs });
const leaf = (tag: string, text: string, attrs?: Record<string, string>): MathNode => ({ tag, text, attrs });
const row = (children: MathNode[]): MathNode => (children.length === 1 ? children[0] : el("mrow", children));
const space = (width: string): MathNode => ({ tag: "mspace", attrs: { width } });
const fence = (text: string, form: "prefix" | "postfix"): MathNode => leaf("mo", text, { form, fence: "true", stretchy: "true", symmetric: "true" });
/** Small raised and lowered parts are set without gaps around their operators. */
const tight = (node: MathNode): MathNode => ({
  ...node, children: node.children?.map(tight), attrs: node.tag === "mo" && !node.attrs?.lspace ? { ...node.attrs, lspace: "0", rspace: "0" } : node.attrs,
});
const FLAT = { stretchy: "false" };

class Unsupported extends Error {}

class Parser {
  private at = 0;
  private depth = 0;
  private readonly tokens: string[];

  constructor(source: string) {
    // A number, a command, or one character. Spaces matter only inside \text.
    this.tokens = source.match(/\\(?:[A-Za-z]+\*?|[\s\S])|\d{1,3}(?:,\d{3})+(?![\d])|\d+(?:\.\d+)?|\.\d+|\s+|[\s\S]/gu) ?? [];
    this.tokens = this.tokens.flatMap((token) => (/^\\[A-Za-z]+\*$/.test(token) && token !== "\\operatorname*" ? [token.slice(0, -1), "*"] : [token]));
  }

  all(): MathNode[] {
    const rows = this.table([]);
    this.skip();
    if (this.at < this.tokens.length) throw new Unsupported();
    return rows.length === 1 && rows[0].length === 1 ? rows[0][0] : [this.grid(rows, "align")];
  }

  private skip(): void { while (/^\s+$/.test(this.tokens[this.at] ?? "")) this.at += 1; }
  private peek(): string | undefined { this.skip(); return this.tokens[this.at]; }
  private next(): string {
    const token = this.peek();
    if (token === undefined) throw new Unsupported();
    this.at += 1;
    return token;
  }
  private expect(token: string): void { if (this.next() !== token) throw new Unsupported(); }

  /** Cells separated by & and rows by \\, up to one of the stops. */
  private table(stops: string[], style: Style = "italic"): MathNode[][][] {
    const rows: MathNode[][][] = [[]];
    for (;;) {
      rows[rows.length - 1].push(this.list([...stops, "&", "\\\\", "\\cr"], style));
      const token = this.peek();
      if (token === "&") this.at += 1;
      else if (token === "\\\\" || token === "\\cr") {
        this.at += 1;
        if (this.tokens[this.at] === "[") { while (this.next() !== "]"); } // \\[4pt]
        rows.push([]);
      } else break;
    }
    const last = rows[rows.length - 1];
    if (rows.length > 1 && last.length === 1 && !last[0].length) rows.pop();
    return rows;
  }

  private grid(rows: MathNode[][][], kind: "align" | "center" | "left"): MathNode {
    return el("mtable", rows.map((cells) => el("mtr", cells.map((cell, index) =>
      el("mtd", cell, { align: kind === "align" ? (cells.length > 1 && index % 2 === 0 ? "right" : "left") : kind })))),
    { kind, ...(kind === "align" ? { displaystyle: "true" } : {}) });
  }

  private list(stops: string[], style: Style): MathNode[] {
    if (++this.depth > 40) throw new Unsupported();
    const out: MathNode[] = [];
    for (;;) {
      const token = this.peek();
      if (token === undefined || stops.includes(token)) break;
      if (token === "}" || token === "\\right" || token === "\\end") throw new Unsupported();
      const atom = this.atom(style, out);
      if (!atom) continue;
      // "n log n" needs a gap before the name too.
      const last = out[out.length - 1];
      if (atom.attrs?.named && last && last.tag !== "mspace" && (last.tag !== "mo" || last.attrs?.form === "postfix")) out.push(space("0.17em"));
      out.push(...this.scripts(atom, style));
    }
    this.depth -= 1;
    return out;
  }

  /** One argument: a group in braces or a single symbol. */
  private argument(style: Style): MathNode {
    if (this.peek() === "{") {
      this.at += 1;
      const inner = this.list(["}"], style);
      this.expect("}");
      return row(inner);
    }
    // \frac12 takes one digit each.
    const token = this.peek();
    if (token && /^\d{2,}$/.test(token)) { this.tokens.splice(this.at, 1, token[0], token.slice(1)); }
    const atom = this.atom(style, []);
    if (!atom) throw new Unsupported();
    return atom;
  }

  /** The literal text of a braced argument, spaces included. */
  private raw(): string {
    this.expect("{");
    let text = "";
    for (let open = 1; ;) {
      const token = this.tokens[this.at++];
      if (token === undefined) throw new Unsupported();
      if (token === "{") open += 1;
      else if (token === "}" && --open === 0) return text;
      else if (token === "$") continue;
      else if (/^\\[A-Za-z]/.test(token)) throw new Unsupported();
      else text += token.replace(/^\\(.)$/, "$1");
    }
  }

  private scripts(base: MathNode, style: Style): MathNode[] {
    let below: MathNode | undefined;
    let above: MathNode | undefined;
    let primes = "";
    for (;;) {
      const token = this.peek();
      if (token === "\\limits" || token === "\\nolimits") this.at += 1;
      else if (token === "'" || token === "’") { this.at += 1; primes += "′"; }
      else if (token === "_" && !below) { this.at += 1; below = this.argument(style); }
      else if (token === "^" && !above) { this.at += 1; above = this.argument(style); }
      else if (token === "_" || token === "^") throw new Unsupported();
      else break;
    }
    if (primes) {
      const prime = leaf("mo", primes, { lspace: "0", rspace: "0" });
      // The prime is drawn raised already; raising it again would lift it off the letter.
      if (above || below) above = above ? row([prime, above]) : prime;
      else return [el("mrow", [base, prime])];
    }
    const stacked = Boolean(base.attrs?.movablelimits || base.attrs?.stacked);
    const spaced = base.attrs?.named;
    if (base.attrs) { const { named: _named, stacked: _stacked, ...attrs } = base.attrs; base = { ...base, attrs }; }
    below = below && tight(below);
    above = above && tight(above);
    let node = base;
    if (below && above) node = el(stacked ? "munderover" : "msubsup", [base, below, above]);
    else if (below) node = el(stacked ? "munder" : "msub", [base, below]);
    else if (above) node = el(stacked ? "mover" : "msup", [base, above]);
    // "log x" needs a gap, "log(x)" does not.
    const following = this.peek();
    return spaced && following && !/^(?:[()[\]{}|,.;:^_&=+\-/<>]|\\left|\\right|\\\\|\\[,;:! ]|\\q?quad|\\end|\\big.*)$/i.test(following) ? [node, space("0.17em")] : [node];
  }

  private delimiter(): string {
    const token = this.next();
    if (!(token in DELIMITERS)) throw new Unsupported();
    return DELIMITERS[token];
  }

  private named(name: string, below: boolean): MathNode {
    return leaf(below ? "mo" : "mi", name, { named: "true", ...(below ? { movablelimits: "true", lspace: "0", rspace: "0" } : name.length === 1 ? { mathvariant: "normal" } : {}) });
  }

  private atom(style: Style, before: MathNode[]): MathNode | null {
    const token = this.next();
    if (token === "{") {
      this.at -= 1;
      return this.argument(style);
    }
    if (/^[\d.]/.test(token) && /\d/.test(token)) return leaf("mn", [...token].map((digit) => styled(digit, style)).join(""));
    if (/^[A-Za-z]$/.test(token)) return this.letters(token, style);
    if (token[0] === "\\") return this.command(token.slice(1), style, before);
    if (token === "-" || token === "−") return this.sign("−", before);
    if (token === "+") return this.sign("+", before);
    if (token === "~") return space("0.25em");
    if (token === ".") {
      if (this.tokens[this.at] === "." && this.tokens[this.at + 1] === ".") { this.at += 2; return leaf("mi", "…", { mathvariant: "normal" }); }
      return leaf("mo", ".", { lspace: "0", rspace: "0" });
    }
    if (token === "(" || token === "[") return leaf("mo", token, { form: "prefix", ...FLAT });
    if (token === ")" || token === "]") return leaf("mo", token, { form: "postfix", ...FLAT });
    if (token === "|") return leaf("mi", "|", { mathvariant: "normal" });
    if (token === "/") return leaf("mo", "/", { lspace: "0", rspace: "0", ...FLAT });
    if (token === "*") return leaf("mo", "∗");
    if (/^[=<>,;:!?]$/.test(token)) return leaf("mo", token, FLAT);
    if (/^[\^_&$%#}]$/.test(token)) throw new Unsupported();
    // Symbols typed directly, such as α or ≤.
    if (/^\p{L}$/u.test(token)) return leaf("mi", styled(token, style), /[Α-Ω]/.test(token) ? { mathvariant: "normal" } : undefined);
    if (/^[\p{S}\p{P}]$/u.test(token)) return leaf("mo", token, FLAT);
    throw new Unsupported();
  }

  private sign(text: string, before: MathNode[]): MathNode {
    const last = before[before.length - 1];
    const unary = !last || last.tag === "mo" && last.attrs?.form !== "postfix" && last.text !== "!";
    return leaf("mo", text, unary ? { form: "prefix", lspace: "0", rspace: "0" } : { form: "infix" });
  }

  /** Answers often write "softmax" or "max" without a command. Products such as mgh stay letters. */
  private letters(first: string, style: Style): MathNode {
    let word = first;
    while (/^[A-Za-z]$/.test(this.tokens[this.at + word.length - 1] ?? "")) word += this.tokens[this.at + word.length - 1];
    if (style === "upright" && word.length > 1 || word.length >= 4 && /[a-z]/.test(word) || word in FUNCTIONS) {
      this.at += word.length - 1;
      return word in FUNCTIONS ? this.named(word, FUNCTIONS[word]) : leaf("mi", word);
    }
    return leaf("mi", styled(first, style), style === "italic" ? undefined : { mathvariant: "normal" });
  }

  private command(name: string, style: Style, before: MathNode[]): MathNode | null {
    if (name in LETTERS) return leaf("mi", styled(LETTERS[name], style));
    if (name in UPRIGHT) return leaf("mi", styled(UPRIGHT[name], style), { mathvariant: "normal" });
    if (name === "neg" || name === "lnot" || name === "forall" || name === "exists" || name === "nexists") return leaf("mo", OPERATORS[name], { lspace: "0", rspace: "0.06em" });
    if (name === "pm" || name === "mp") return this.sign(OPERATORS[name], before);
    if (name in OPERATORS) return leaf("mo", OPERATORS[name], FLAT);
    if (name in LARGE) return leaf("mo", LARGE[name], { movablelimits: "true", largeop: "true" });
    if (name in INTEGRALS) return leaf("mo", INTEGRALS[name], { largeop: "true" });
    if (name in FUNCTIONS) return this.named(name.replace(/^(lim|arg)(?=.)/, "$1 "), FUNCTIONS[name]);
    if (name in SPACES) return space(SPACES[name]);
    if (/^\s$/.test(name)) return space("0.25em");
    if (IGNORED.has(name)) return null;
    if (`\\${name}` in DELIMITERS) return leaf("mo", DELIMITERS[`\\${name}`], { form: /^(?:l|\{)/.test(name) ? "prefix" : "postfix", ...FLAT });
    if (PLAIN_TEXT.has(name)) {
      const text = this.raw();
      // Edge spaces collapse in MathML unless they are no-break spaces.
      return leaf("mtext", (name === "textbf" ? [...text].map((character) => styled(character, "bold")).join("") : text).replace(/^\s+|\s+$/g, "\u00a0"));
    }
    if (name.startsWith("operatorname")) {
      const inner = this.raw().replace(/\s+/g, " ").trim();
      return this.named(inner, name.endsWith("*"));
    }
    if (name in STYLES) return this.argument(STYLES[name]);
    if (/^[dtc]?frac$/.test(name)) return el("mfrac", [this.argument(style), this.argument(style)], name === "dfrac" || name === "cfrac" ? { displaystyle: "true" } : undefined);
    if (/^[dt]?binom$/.test(name)) return el("mrow", [fence("(", "prefix"), el("mfrac", [this.argument(style), this.argument(style)], { linethickness: "0" }), fence(")", "postfix")]);
    if (name === "sqrt") {
      if (this.peek() !== "[") return el("msqrt", [this.argument(style)]);
      this.at += 1;
      const index = row(this.list(["]"], style));
      this.expect("]");
      return el("mroot", [this.argument(style), index]);
    }
    if (name in ACCENTS) {
      const [mark, wide] = ACCENTS[name];
      return el("mover", [this.argument(style), leaf("mo", mark, { stretchy: String(wide) })], { accent: "true", ...(name === "overbrace" ? { stacked: "true" } : {}) });
    }
    if (name in UNDER) return el("munder", [this.argument(style), leaf("mo", UNDER[name], { stretchy: "true" })], name === "underbrace" ? { stacked: "true" } : {});
    if (name === "overset" || name === "stackrel") { const over = this.argument(style); return el("mover", [this.argument(style), over]); }
    if (name === "underset") { const under = this.argument(style); return el("munder", [this.argument(style), under]); }
    if (name === "xrightarrow" || name === "xleftarrow") return el("mover", [leaf("mo", name[1] === "r" ? "→" : "←", { stretchy: "true" }), el("mpadded", [this.argument(style)], { width: "+1em", lspace: "0.5em" })]);
    if (name === "not") {
      const atom = this.atom(style, before);
      if (!atom?.text) throw new Unsupported();
      return { ...atom, text: `${atom.text}\u0338`.normalize("NFC") };
    }
    if (name === "bmod") return leaf("mo", "mod", { lspace: "0.22em", rspace: "0.22em" });
    if (name === "pmod") return el("mrow", [space("0.5em"), leaf("mo", "(", FLAT), leaf("mi", "mod"), space("0.3em"), this.argument(style), leaf("mo", ")", FLAT)]);
    if (name === "tag") return leaf("mtext", `\u2003(${this.raw()})`);
    if (name === "label") { this.raw(); return null; }
    if (/^[bB]igg?[lrm]?$/.test(name)) {
      const size = { b: "1.2em", B: "1.8em", bg: "2.4em", Bg: "3em" }[name[0] + (/igg/.test(name) ? "g" : "")]!;
      return leaf("mo", this.delimiter(), { form: name.endsWith("r") ? "postfix" : "prefix", stretchy: "true", symmetric: "true", minsize: size, maxsize: size });
    }
    if (name === "left") {
      const parts: MathNode[] = [];
      const open = this.delimiter();
      if (open) parts.push(fence(open, "prefix"));
      for (;;) {
        parts.push(row(this.list(["\\right", "\\middle"], style)));
        if (this.next() === "\\right") break;
        parts.push(leaf("mo", this.delimiter(), { form: "infix", fence: "true", stretchy: "true", symmetric: "true" }));
      }
      const close = this.delimiter();
      if (close) parts.push(fence(close, "postfix"));
      return el("mrow", parts);
    }
    if (name === "begin") {
      const kind = this.raw();
      const fences = ENVIRONMENTS[kind];
      if (!fences) throw new Unsupported();
      if (kind === "array" || kind === "alignedat") this.raw();
      const rows = this.table(["\\end"], style);
      this.expect("\\end");
      if (this.raw() !== kind) throw new Unsupported();
      const grid = this.grid(rows, kind === "cases" ? "left" : /matrix|array|gather/.test(kind) ? "center" : "align");
      return el("mrow", [...(fences[0] ? [fence(fences[0], "prefix")] : []), grid, ...(fences[1] ? [fence(fences[1], "postfix")] : [])]);
    }
    throw new Unsupported();
  }
}

/** The formula as MathML elements, or null when any part of it is not understood. */
export function parseLatex(latex: string): MathNode[] | null {
  if (!latex.trim() || latex.length > 3000) return null;
  try {
    const nodes = new Parser(latex
      // $d_model$ means one subscript, though LaTeX itself would take only the m.
      .replace(/_([a-z]{3,})(?![A-Za-z{(])/g, "_{\\text{$1}}")).all();
    return nodes.length ? nodes : null;
  } catch (problem) {
    if (problem instanceof Unsupported) return null;
    throw problem;
  }
}
