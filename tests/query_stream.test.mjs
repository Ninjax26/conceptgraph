import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/services/queryStream.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
const { readQueryStream } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

function stream(...events) {
  const bytes = new TextEncoder().encode(events.map(event => JSON.stringify(event) + "\n").join(""));
  return new Response(new ReadableStream({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  }), { headers: { "Content-Type": "application/x-ndjson" } });
}

test("handles fragmented UTF-8 and preserves citation markers and sources", async () => {
  const stages = [], answers = [];
  const result = await readQueryStream(stream(
    { stage: "ranking" }, { result: { sources: ["x"] } },
    { text: "20 °C [Source 1]" }, { text: ".\nDone." }, { done: true },
  ), { stage: label => stages.push(label), answer: partial => answers.push(partial.answer) });
  assert.deepEqual(result.sources, ["x"]);
  assert.equal(result.answer, "20 °C [Source 1].\nDone.");
  assert.deepEqual(answers, ["20 °C [Source 1]", result.answer]);
  assert.equal(stages.length, 1);
});

test("rejects interrupted streams, provider errors and text before metadata", async () => {
  const progress = { stage() {}, answer() {} };
  await assert.rejects(readQueryStream(stream({ result: {} }, { text: "unfinished" }), progress), /early/);
  await assert.rejects(readQueryStream(stream({ error: "unavailable" }), progress), /unavailable/);
  await assert.rejects(readQueryStream(stream({ text: "draft" }), progress), /Invalid/);
});

test("can read a pre-deployment JSON response", async () => {
  const answer = await readQueryStream(Response.json({ answer: "complete" }), {});
  assert.equal(answer.answer, "complete");
});
