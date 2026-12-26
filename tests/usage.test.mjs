import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/lib/usage.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { left, megabytes, plural, untilReset, uploadBlock } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

const limits = { questions: 10, uploads: 2, documents: 5, courses: 3, source_bytes: 50 * 1048576, pages: 500, pending: 1 };
const usage = (used = {}) => ({ limits, used: { questions: 0, uploads: 0, documents: 0, courses: 0, source_bytes: 0, pages: 0, pending: 0, ...used } });

test("uploads are explained before they are refused", () => {
  assert.equal(uploadBlock(undefined), null); // Legacy shared workspace.
  assert.equal(uploadBlock(usage()), null);
  assert.equal(uploadBlock(usage({ courses: 3 })), null); // An existing course still accepts PDFs.
  assert.match(uploadBlock(usage({ pending: 1, uploads: 2 })).title, /still processing/);
  assert.match(uploadBlock(usage({ documents: 5 })).title, /5 PDFs/);
  assert.match(uploadBlock(usage({ pages: 500 })).title, /full/);
  assert.match(uploadBlock(usage({ uploads: 2 })).title, /No uploads left/);
});

test("amounts never go negative and reset at midnight UTC", () => {
  assert.equal(left(usage({ questions: 12 }), "questions"), 0);
  assert.equal(untilReset(new Date("2026-12-31T23:59:00Z")), 60_000);
  assert.equal(untilReset(new Date("2026-02-28T00:00:00Z")), 86_400_000);
  assert.deepEqual([megabytes(limits.source_bytes), megabytes(1258291), plural(1, "PDF"), plural(0, "PDF")], ["50", "1.2", "1 PDF", "0 PDFs"]);
});
