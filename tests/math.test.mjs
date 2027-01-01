import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const load = async (path, imports = {}) => {
  let source = await readFile(new URL(path, import.meta.url), "utf8");
  for (const [name, url] of Object.entries(imports)) source = source.replace(`"${name}"`, JSON.stringify(url));
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
  return `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`;
};
const latexUrl = await load("../src/lib/latex.ts");
const { parseLatex } = await import(latexUrl);
const { formatMath, markedFormula, readableMath } = await import(await load("../src/lib/math.ts", { "./latex": latexUrl }));

// Show a marked formula as <latex>, or <<latex>> when it has its own line.
const seen = (markdown) => formatMath(markdown).replace(/`([^`]*)`/g, (all, code) => {
  const formula = markedFormula(code);
  return formula ? (formula.display ? `<<${formula.latex}>>` : `<${formula.latex}>`) : all;
});
const flat = (nodes) => nodes.map((node) => node.tag === "mspace" ? "" : node.text ?? `${node.tag}(${node.children.map((child) => flat([child])).join(" ")})`).join("");
const shape = (latex) => { const nodes = parseLatex(latex); return nodes && flat(nodes); };
const r = String.raw;

test("attention formulas become readable", () => {
  assert.equal(readableMath(String.raw`\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{QK^T}{\sqrt{d_k}}\right)V`),
    "Attention(Q, K, V) = softmax((QKᵀ)/(√(d_k)))V");
  assert.equal(readableMath(String.raw`\mathrm{MultiHead}(Q,K,V)=\mathrm{Concat}(\mathrm{head}_1,\ldots,\mathrm{head}_h)W^O`),
    "MultiHead(Q,K,V)=Concat(head₁,…,head_h)Wᴼ");
  assert.equal(readableMath(String.raw`d_{\text{model}} = 512,\; x_{i+1} \leq \alpha^{2}`), "d_(model) = 512, x_(i+1) ≤ α²".replace("x_(i+1)", "xᵢ₊₁"));
});

test("formulas become fractions, roots and scripts", () => {
  assert.equal(shape(r`\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{QK^T}{\sqrt{d_k}}\right)V`),
    "Attention(Q,K,V)=softmaxmrow(( mfrac(mrow(Q msup(K T)) msqrt(msub(d k))) ))V");
  assert.equal(shape(r`x_i^2`), "msubsup(x i 2)");
  assert.equal(shape(r`\sum_{i=1}^{n} x_i`), "munderover(∑ mrow(i = 1) n)msub(x i)");
  assert.equal(shape(r`\sqrt[3]{8}`), "mroot(8 3)");
  assert.equal(shape(r`\frac12`), "mfrac(1 2)");
  assert.equal(shape(r`f''(x)`), "mrow(f ′′)(x)");
  assert.equal(shape(r`\mathbb{E}[X] \in \mathbb{R}^{n}`), "𝔼[X]∈msup(ℝ n)");
  assert.equal(shape(r`PE_{(pos,2i)} = \sin(pos/10000^{2i/d_{\text{model}}})`).includes("sin"), true);
});

test("matrices, cases and aligned steps keep their rows", () => {
  assert.equal(shape(r`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`), "mrow(( mtable(mtr(mtd(1) mtd(2)) mtr(mtd(3) mtd(4))) ))");
  assert.match(shape(r`\begin{cases} 1 & x > 0 \\ 0 & \text{otherwise} \end{cases}`), /^mrow\(\{ mtable\(mtr\(mtd\(1\).*otherwise/);
  assert.match(shape(r`a &= b \\ &= c`), /^mtable\(mtr\(mtd\(a\) mtd\(= b\)\) mtr\(mtd\(\) mtd\(= c\)\)\)$/);
});

test("words written without a command stay words, products stay letters", () => {
  assert.equal(parseLatex("softmax(x)")[0].text, "softmax");
  assert.equal(parseLatex("max(0, x)")[0].text, "max");
  assert.equal(shape("E = mgh"), "E=mgh");
  assert.equal(parseLatex("E = mgh").length, 5);
  assert.equal(shape("d_model"), "msub(d model)");
});

test("a minus sign after an operator belongs to its number", () => {
  assert.equal(parseLatex("x = -1")[2].attrs.form, "prefix");
  assert.equal(parseLatex("x - 1")[1].attrs.form, "infix");
});

test("anything not understood is refused whole, never drawn in part", () => {
  for (const latex of [r`\unknown{x}`, r`\frac{a}{b`, r`x}`, r`\left( x`, r`x_`, r`x_1_2`, r`\begin{pmatrix} 1`, r`\begin{tikzpicture}\end{tikzpicture}`, r`\href{javascript:alert(1)}{x}`, "", " ", "{".repeat(200) + "}".repeat(200), "x".repeat(4000)])
    assert.equal(parseLatex(latex), null, latex.slice(0, 40));
});

test("the parser only makes typesetting elements", () => {
  const allowed = new Set(["mi", "mn", "mo", "mtext", "mspace", "mrow", "mfrac", "msqrt", "mroot", "msub", "msup", "msubsup", "munder", "mover", "munderover", "mtable", "mtr", "mtd", "mpadded"]);
  const walk = (node) => { assert.ok(allowed.has(node.tag), node.tag); node.children?.forEach(walk); };
  for (const latex of [r`\text{<script>alert(1)</script>} + \hat{x} \xrightarrow{k} \binom{n}{k} \pmod{5}`, r`\overbrace{a+b}^{n} \underbrace{c}_{m} \overline{AB} \not= \big( x \big) \left.\frac{df}{dx}\right|_{x=0}`])
    parseLatex(latex).forEach(walk);
});

test("every delimiter works and citations survive", () => {
  assert.equal(seen(r`Uses $d_k$ and \(h = 8\) heads [Source 1, p. 4].`), "Uses <d_k> and <h = 8> heads [Source 1, p. 4].");
  assert.equal(seen("Then: $$a_1 = b^2$$ [Source 2]"), "Then: \\\n<<a_1 = b^2>> [Source 2]");
  assert.equal(seen("\\[x\n= y_1\\]"), "<<x = y_1>>");
  assert.equal(seen("$P(A|B)_k$"), "<P(A|B)_k>");
});

test("a displayed formula has its own line without leaving its list", () => {
  assert.equal(seen("So\n$$x_1$$\nwhere"), "So\n\\\n<<x_1>>\\\nwhere");
  assert.equal(seen("So\n\n$$x_1$$\n\nwhere"), "So\n\n<<x_1>>\n\nwhere");
  assert.equal(seen("- $$x_1$$ [Source 1]\n- next"), "- <<x_1>> [Source 1]\n- next");
  assert.equal(seen("- Loss: $$x_1$$\n- next"), "- Loss: \\\n<<x_1>>\n- next");
  assert.equal(seen("| a | $$x_1$$ | b |"), "| a | <<x_1>> | b |");
});

test("formulas without delimiters are found in the sentence", () => {
  assert.equal(seen(r`- MultiHead = \text{Concat}(\text{head}_1, ..., \text{head}_h)W^O [Source 2, p. 5]`),
    r`- <MultiHead = \text{Concat}(\text{head}_1, ..., \text{head}_h)W^O> [Source 2, p. 5]`);
  assert.equal(seen(r`The rate is \frac{a}{b}, where a is small.`), r`The rate is <\frac{a}{b}>, where a is small.`);
  assert.equal(seen("Sorting takes O(n^2) time, and 10^-9 seconds each."), "Sorting takes <O(n^2)> time, and <10^{-9}> seconds each.");
  assert.equal(seen("**E = mc^2** holds [Source 1]."), "**<E = mc^2>** holds [Source 1].");
  assert.equal(seen("| x^2 | y |"), "| <x^2> | y |");
  assert.equal(seen(r`It uses (\alpha = 1) here.`), r`It uses (<\alpha = 1>) here.`);
});

test("what the typesetter cannot read is still readable", () => {
  assert.equal(formatMath(r`Then \frac{a}{b} \weird{c}_1 holds`), "Then a/b weird{c}₁ holds");
});

test("ordinary text, money, code and malformed input are left alone", () => {
  for (const text of ["It costs $5 to $10 and snake_case_name stays.", "**Bold** and *italic* [Source 1]", "`$a_1$` and ```\n\\frac{a}{b}\n```", "Path C:\\new\\folder", "Use user_id and t_id, or file_name.txt", "See [x^2](https://example.com/a_b) and https://example.com/x_1", "A plan - a good one - in 3 steps", "_emphasis_ and __strong__", r`quoted d\_k and a\^b`]) assert.equal(formatMath(text), text);
  assert.equal(typeof formatMath(r`\frac{\frac{a}{ $x`), "string");
});

test("references quoted from a paper stay in the sentence", () => {
  const quote = r`embeddings \[9\], and \[12, 13\] or \[see a\_b\] [Source 2, p. 9]`;
  assert.equal(formatMath(quote), quote);
  assert.equal(seen(r`\[\alpha + 1\]`), r`<<\alpha + 1>>`);
});
