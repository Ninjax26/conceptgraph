import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/sampleClaims.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { CLAIMS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const courses = await Promise.all(["course.json", "course-technical.json"].map(async (name) =>
  JSON.parse(await readFile(new URL(`../public/sample/${name}`, import.meta.url), "utf8"))));
const flat = (text) => text.split(/\s+/).join(" ").trim();

test("every saved answer is covered, unchanged, by its lines", () => {
  const examples = courses.flatMap((course) => course.saved_examples);
  assert.deepEqual(Object.keys(CLAIMS).sort(), examples.map((item) => item.question).sort());
  for (const example of examples) assert.equal(CLAIMS[example.question].map((claim) => claim.text).join(" "), flat(example.answer), example.question);
});

test("every thread ends on literal text of a page the answer cites", () => {
  for (const course of courses) for (const example of course.saved_examples) for (const claim of CLAIMS[example.question]) {
    if (!claim.quote) continue;
    assert.ok(example.sources.some(([file, page]) => file === claim.file && page === claim.page), `${claim.file} p.${claim.page} is not cited`);
    const page = course.documents.find((doc) => doc.filename === claim.file).pages[claim.page - 1];
    assert.ok(flat(page.text).includes(claim.quote), claim.quote);
  }
});
