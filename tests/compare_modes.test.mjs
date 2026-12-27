import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { act, create } from "react-test-renderer";
import { createServer } from "vite";

test("usage refreshes preserve pending and completed comparisons without spending more questions", async (t) => {
  const mocks = {
    "@/components/SessionContext": `
      export const usage = { limits: { questions: 10 }, used: { questions: 1 } };
      export const useReviewerSession = () => ({ usage });
    `,
    "@/components/workspace/ResultView": "export const MODE_LABEL = { vector_only: 'Vector', one_hop: 'One hop', two_hop: 'Two hops' };",
    "@/services/api": `
      export const calls = [];
      export const sendQuery = (question, courseId, mode) =>
        new Promise(resolve => calls.push({ mode, resolve }));
    `,
  };
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    esbuild: { jsx: "automatic" },
    plugins: [{
      name: "comparison-fixtures",
      resolveId(id) {
        if (id in mocks) return "\0" + id;
        if (id.startsWith("@/")) return this.resolve(id.replace("@/", "/src/"));
      },
      load(id) { if (id.startsWith("\0")) return mocks[id.slice(1)]; },
    }],
  });
  t.after(() => server.close());
  const { CompareModes } = await server.ssrLoadModule("/src/components/workspace/CompareModes.tsx");
  const { calls } = await server.ssrLoadModule("@/services/api");
  const { usage } = await server.ssrLoadModule("@/components/SessionContext");
  const result = mode => ({
    graph_metadata: { retrieval_mode: mode, displayed_nodes: 0 },
    sources: [{ source_id: mode, document_name: mode + ".pdf", page_number: 1 }],
  });
  const answer = result("two_hop");
  // Dashboard creates a fresh wrapper on each session update.
  const render = (result = answer) => createElement(CompareModes, {
    question: "What changed?", courseId: "demo", existing: { mode: "two_hop", result },
  });
  let tree;
  await act(async () => { tree = create(render()); });
  t.after(() => act(() => tree.unmount()));
  const button = () => tree.root.findByType("button");
  const count = () => tree.root.findByType("summary").findByType("span").children.join("");
  await act(async () => { button().props.onClick(); });
  await act(async () => { calls[0].resolve(result("vector_only")); });
  assert.equal(count(), "2/3 run");
  usage.used.questions++;
  await act(async () => { tree.update(render()); });
  assert.equal(count(), "2/3 run");
  assert.equal(button().props.disabled, true);
  await act(async () => { calls[1].resolve(result("one_hop")); });
  usage.used.questions++;
  await act(async () => { tree.update(render()); });
  assert.equal(count(), "3/3 run");
  assert.equal(button().props.disabled, true);
  const sources = () => tree.root.findAllByType("span").map(span => span.props.title).filter(Boolean);
  assert.deepEqual(sources(), ["vector_only.pdf", "one_hop.pdf", "two_hop.pdf"]);
  assert.deepEqual(calls.map(call => call.mode), ["vector_only", "one_hop"]);

  await act(async () => { tree.update(render(result("two_hop"))); });
  assert.equal(count(), "1/3 run");
  assert.deepEqual(sources(), ["two_hop.pdf"]);
  assert.equal(button().props.disabled, false);
});
