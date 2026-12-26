/* Upload/graph status helpers, moved unchanged from the previous Dashboard. */
import type { GraphStatus, UploadStatusResponse } from "@/services/api";

export function formatRelativeTime(value: string | null | undefined): string {
  if (!value) return "unknown";
  const elapsed = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(elapsed / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function graphStatusLabel(status: GraphStatus): string {
  if (status === "GRAPH_READY") return "Graph ready";
  if (status === "GRAPH_PARTIAL") return "Partial graph";
  return "No graph";
}

export function graphRecoveryExhausted(job: UploadStatusResponse): boolean {
  const result = job.result_json;
  if (!result) return false;
  const noBatchesRemaining = result.graph_batches_skipped === 0 && result.graph_batches_failed === 0;
  if (!noBatchesRemaining) return false;
  if (result.graph_relationship_pass_version === 3 && result.graph_global_linking_succeeded === true) return true;
  if (result.graph_relationship_pass_version === 4 && result.graph_global_linking_processed === true) return true;
  return job.graph_node_count < 2
    && typeof result.graph_batches_total === "number"
    && result.graph_batches_total > 0
    && typeof result.graph_batches_succeeded === "number"
    && result.graph_batches_succeeded >= result.graph_batches_total;
}

/** Matches READER_VERSION in app/core/processing.py. */
const READER_VERSION = 2;

/** A ready PDF whose text was read before the reader last improved. */
export function readByOldReader(job: UploadStatusResponse): boolean {
  if (job.status !== "ready" || !job.result_json) return false;
  const version = job.result_json.reader_version;
  return (typeof version === "number" ? version : 1) < READER_VERSION;
}

/** Retry / Read again / Build graph / Continue graph, using the API's eligibility rules. */
export function retryAction(job: UploadStatusResponse): "Retry" | "Read again" | "Build graph" | "Continue graph" | null {
  if (job.status === "failed" && job.retryable) return "Retry";
  if (readByOldReader(job)) return job.attempt_count < 8 ? "Read again" : null;
  if (
    job.status === "ready" &&
    (job.graph_status === "READY_WITHOUT_GRAPH" || job.graph_status === "GRAPH_PARTIAL") &&
    !graphRecoveryExhausted(job) &&
    job.attempt_count < 8
  ) {
    return job.graph_status === "GRAPH_PARTIAL" ? "Continue graph" : "Build graph";
  }
  return null;
}

export function graphCoverageLabel(resultJson: Record<string, unknown> | null | undefined): string | null {
  if (!resultJson) return null;
  const represented = resultJson.graph_sections_succeeded;
  const total = resultJson.graph_sections_total;
  if (typeof represented !== "number" || typeof total !== "number" || total <= 0) return null;
  const processed = resultJson.graph_sections_processed;
  const empty = resultJson.graph_sections_empty;
  if (typeof processed === "number" && typeof empty === "number") {
    return `${processed} of ${total} sections processed · ${represented} contributed${empty > 0 ? ` · ${empty} returned no concepts` : ""}`;
  }
  return `${total} sections scanned locally · ${represented} contributed to graph`;
}

export function chunkCoverageLabel(resultJson: Record<string, unknown> | null | undefined): string | null {
  if (!resultJson) return null;
  const indexed = resultJson.chunks_indexed;
  const total = resultJson.chunks_total;
  if (typeof indexed !== "number" || indexed <= 0) return null;
  if (typeof total === "number" && total > 0) return `${indexed} of ${total} chunks searchable`;
  return `${indexed} chunks searchable`;
}

export function graphLimitLabel(resultJson: Record<string, unknown> | null | undefined): string | null {
  if (!resultJson) return null;
  if (Array.isArray(resultJson.graph_batch_diagnostics) && resultJson.graph_batch_diagnostics.some((entry: unknown) =>
    entry !== null && typeof entry === "object" && (entry as Record<string, unknown>).category === "application_budget")) {
    return "Shared application provider budget reached; validated progress was checkpointed";
  }
  if (resultJson.graph_provider_limited === true) {
    const completed = resultJson.graph_checkpointed_batches;
    return typeof completed === "number"
      ? `Provider quota reached; ${completed} validated batches checkpointed`
      : "Provider quota reached; validated graph progress was checkpointed";
  }
  if (resultJson.graph_extraction_budget_applied === true) {
    const total = resultJson.graph_batches_total;
    const succeeded = resultJson.graph_batches_succeeded;
    const failed = resultJson.graph_batches_failed;
    const attempted = typeof succeeded === "number" && typeof failed === "number" ? succeeded + failed : null;
    if (typeof total === "number" && attempted !== null) {
      return `Free-demo graph budget: ${attempted} of ${total} batches checkpointed or attempted; use Continue graph for the next set`;
    }
    return "Free-demo graph sampling applied; all PDF chunks remain searchable";
  }
  return null;
}

export function ocrSummaryLabel(resultJson: Record<string, unknown> | null | undefined): string | null {
  if (!resultJson) return null;
  const scanned = typeof resultJson.ocr_pages === "number" ? resultJson.ocr_pages : 0;
  const mixed = typeof resultJson.hybrid_text_ocr_pages === "number" ? resultJson.hybrid_text_ocr_pages : 0;
  const pages = scanned + mixed;
  if (pages <= 0) return null;
  const confidence = resultJson.ocr_average_confidence;
  const pageLabel = `${pages} ${pages === 1 ? "page" : "pages"}`;
  const mixedLabel = mixed > 0 ? ` · ${mixed} mixed text/image` : "";
  return typeof confidence === "number"
    ? `OCR used on ${pageLabel}${mixedLabel} · engine confidence ${Math.round(confidence)}/100`
    : `OCR used on ${pageLabel}${mixedLabel}`;
}

export function extractionWarningLabel(resultJson: Record<string, unknown> | null | undefined): string | null {
  const count = resultJson?.extraction_warning_pages;
  if (typeof count !== "number" || count <= 0) return null;
  const numbers = resultJson?.extraction_warning_page_numbers;
  const pages = Array.isArray(numbers)
    ? numbers.filter((value): value is number => typeof value === "number" && Number.isInteger(value) && value > 0).slice(0, 8)
    : [];
  return `${count} ${count === 1 ? "page needs" : "pages need"} extraction review${pages.length ? ` · pages ${pages.join(", ")}` : ""}`;
}

export function formatProviderReason(reason: string): string {
  return ({
    RateLimitError: "quota or rate limit",
    AuthenticationError: "key rejected",
    PermissionDeniedError: "permission denied",
    BadRequestError: "request rejected",
    APIConnectionError: "connection error",
    APITimeoutError: "timeout",
    InternalServerError: "provider server error",
    CircuitOpen: "temporarily skipped after an earlier failure",
    NotConfigured: "not configured",
  } as Record<string, string>)[reason] ?? "unavailable";
}

export function friendlyUploadError(message: string | null | undefined): string {
  if (!message) return "Document processing failed. Please retry.";
  const normalized = message.toLowerCase();
  if (normalized.includes("different loop") || normalized.includes("future pending")) {
    return "The processing worker restarted unexpectedly. This issue is fixed; retry the document.";
  }
  if (normalized.includes("413") || normalized.includes("tokens per minute") || normalized.includes("rate_limit")) {
    return "The AI service could not process this request at the time. Retry with the optimized pipeline.";
  }
  if (normalized.includes("api key") || normalized.includes("unauthorized")) {
    return "The AI provider was not configured when this upload ran. Retry it now.";
  }
  return message.length > 180 ? "Document processing failed. Please retry it or upload another PDF." : message;
}

/** Human label for a backend processing stage string, e.g. "GRAPH_EXTRACTION". */
export function stageLabel(stage: string | null | undefined): string {
  if (!stage) return "Queued";
  const text = stage.replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Strip the "API request failed:" prefix the API client adds, for display. */
export function cleanError(message: string): string {
  return message.replace(/^API request failed:\s*/i, "");
}
