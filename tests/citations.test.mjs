import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/citations.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { linkCitations, parseCitationHref, isRefusal, REFUSAL_TEXT } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("valid source labels become citation links", () => {
  const { markdown, cited } = linkCitations("HTTP comes first [Source 1, p. 1]. TLS next [Source 2].", 2);
  assert.equal(markdown, "HTTP comes first [1](#cite-1-p1). TLS next [2](#cite-2).");
  assert.deepEqual(cited, [1, 2]);
});

test("out-of-range and escaped labels stay literal", () => {
  const { markdown, cited } = linkCitations("A [Source 3] and \\[Source 1] quoted.", 2);
  assert.equal(markdown, "A [Source 3] and \\[Source 1] quoted.");
  assert.deepEqual(cited, []);
});

test("typographic labels are recognised", () => {
  assert.equal(linkCitations("See 【Source 1】.", 1).markdown, "See [1](#cite-1).");
});

test("citation hrefs round-trip", () => {
  assert.deepEqual(parseCitationHref("#cite-4-p12"), { index: 4, page: 12 });
  assert.deepEqual(parseCitationHref("#cite-2"), { index: 2, page: null });
  assert.equal(parseCitationHref("https://example.com"), null);
});

test("refusals are detected only from the exact refusal text or no sources", () => {
  assert.equal(isRefusal(REFUSAL_TEXT, 0), true);
  assert.equal(isRefusal("", 0), true);
  assert.equal(isRefusal("An answer [Source 1].", 1), false);
});
