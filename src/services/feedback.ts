import { API_BASE_URL, fetchJson, fetchWithTimeout, type QueryResponse } from "@/services/api";

export type Verdict = "right" | "wrong";
export type Reason = "incorrect" | "incomplete" | "wrong_page" | "should_answer" | "other";

export interface Counts { right: number; wrong: number; refused_right: number; refused_wrong: number; people: number }
export interface FeedbackReport {
  id: string; at: string; reason: Reason; refused: boolean; provider: string; retrieval_mode: string; confidence: string;
  yours: boolean; resolved: boolean; question: string; answer: string; comment: string; course_name: string;
  sources: Array<{ document: string; page: number | null }>;
}
export interface FeedbackPage {
  others: Counts; yours: Counts; reasons: Partial<Record<Reason, number>>; open_reports: number; reports: FeedbackReport[];
}

/** A vote carries no text. `report` is added only when the person presses Send. */
export async function rateAnswer(answerId: string, courseId: string, response: QueryResponse, refused: boolean, verdict: Verdict,
  report?: { reason: Reason; comment: string; question: string }): Promise<void> {
  const meta = response.graph_metadata;
  const mode = [meta.retrieval_mode, meta.requested_mode].find((value) => value === "vector_only" || value === "one_hop" || value === "two_hop");
  await fetchWithTimeout(`${API_BASE_URL}/feedback/${answerId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    timeout: 15000,
    body: JSON.stringify({
      course_id: courseId, verdict, refused, provider: response.generation_metadata.provider_used,
      retrieval_mode: mode ?? "two_hop", confidence: response.confidence.level,
      ...(report ? { report: {
        ...report, answer: response.answer.slice(0, 20000),
        sources: response.sources.filter((source) => source.document_id).slice(0, 30)
          .map((source) => ({ document_id: source.document_id, page: source.page_number ?? null })),
      } } : {}),
    }),
  });
}

export const getFeedback = (resolved: boolean): Promise<FeedbackPage> =>
  fetchJson<FeedbackPage>(`${API_BASE_URL}/feedback?resolved=${resolved}`, { cache: "no-store", timeout: 15000 });

export async function resolveReport(id: string, resolved: boolean): Promise<void> {
  await fetchWithTimeout(`${API_BASE_URL}/feedback/reports/${id}`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, timeout: 15000, body: JSON.stringify({ resolved }),
  });
}
