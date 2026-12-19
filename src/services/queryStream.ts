import type { QueryResponse } from "./api";

export interface QueryProgress {
  stage: (label: string) => void;
  answer: (value: QueryResponse) => void;
}

const labels: Record<string, string> = {
  resolving: "Checking available documents…",
  retrieving: "Finding relevant passages…",
  ranking: "Ranking passages and checking evidence…",
  generating: "Writing the answer and checking citations…",
};

export async function readQueryStream(response: Response, progress: QueryProgress): Promise<QueryResponse> {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson")) {
    return response.json(); // Older servers still return the original JSON envelope.
  }
  if (!response.body) throw new Error("Missing answer stream.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let result: QueryResponse | undefined;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("The answer stream ended early. Please try again.");
      pending += value;
      let end;
      while ((end = pending.indexOf("\n")) >= 0) {
        const event = JSON.parse(pending.slice(0, end));
        pending = pending.slice(end + 1);
        if (event.error) throw new Error(event.error);
        if (event.stage && Object.prototype.hasOwnProperty.call(labels, event.stage)) progress.stage(labels[event.stage]);
        else if (event.result && !result) result = { ...event.result, answer: "" };
        else if (typeof event.text === "string" && result) {
          result = { ...result, answer: result.answer + event.text };
          progress.answer(result);
        } else if (event.done && result?.answer) return result;
        else throw new Error("Invalid answer stream.");
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
