import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/math.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { formatMath, readableMath } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("attention formulas become readable", () => {
  assert.equal(readableMath(String.raw`\text{Attention}(Q, K, V) = \text{softmax}\left(\frac{QK^T}{\sqrt{d_k}}\right)V`),
    "Attention(Q, K, V) = softmax((QKᵀ)/(√(d_k)))V");
  assert.equal(readableMath(String.raw`\mathrm{MultiHead}(Q,K,V)=\mathrm{Concat}(\mathrm{head}_1,\ldots,\mathrm{head}_h)W^O`),
    "MultiHead(Q,K,V)=Concat(head₁,…,head_h)Wᴼ");
  assert.equal(readableMath(String.raw`d_{\text{model}} = 512,\; x_{i+1} \leq \alpha^{2}`), "d_(model) = 512, x_(i+1) ≤ α²".replace("x_(i+1)", "xᵢ₊₁"));
});

test("every delimiter works and citations survive", () => {
  assert.equal(formatMath(String.raw`Uses $d_k$ and \(h = 8\) heads [Source 1, p. 4].`), "Uses `d_k` and `h = 8` heads [Source 1, p. 4].");
  assert.match(formatMath(String.raw`Then: $$a_1 = b^2$$ [Source 2]`), /\n\n`a₁ = b²`\n\n \[Source 2\]/);
  assert.match(formatMath("\\[x\n= y_1\\]"), /`x = y₁`/);
});

test("undelimited LaTeX cannot turn into italics", () => {
  assert.equal(formatMath(String.raw`- MultiHead = \text{Concat}(\text{head}_1, ..., \text{head}_h)W^O [Source 2, p. 5]`),
    String.raw`- MultiHead = Concat(head₁, ..., head\_h)Wᴼ [Source 2, p. 5]`);
});

test("ordinary text, money, code and malformed input are left alone", () => {
  for (const text of ["It costs $5 to $10 and snake_case_name stays.", "**Bold** and *italic* [Source 1]", "`$a_1$` and ```\n\\frac{a}{b}\n```", "Path C:\\new\\folder"]) assert.equal(formatMath(text), text);
  assert.equal(typeof formatMath(String.raw`\frac{\frac{a}{ $x`), "string");
});

test("references quoted from a paper stay in the sentence", () => {
  const quote = String.raw`embeddings \[9\], and \[12, 13\] or \[see a\_b\] [Source 2, p. 9]`;
  assert.equal(formatMath(quote), quote);
  assert.match(formatMath(String.raw`\[\alpha + 1\]`), /`α \+ 1`/);
});
