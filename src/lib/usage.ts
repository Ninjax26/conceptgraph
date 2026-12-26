import type { Usage } from "@/components/SessionContext";

export type Limit = Exclude<keyof Usage["limits"], "retries">;

export const refreshUsage = (): void => { window.dispatchEvent(new Event("conceptgraph:usage")); };

export function left(usage: Usage, key: Limit): number {
  return Math.max(0, usage.limits[key] - usage.used[key]);
}

export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

export function megabytes(bytes: number): string {
  const value = bytes / 1048576;
  return Number.isInteger(value) || value >= 100 ? String(Math.round(value)) : value.toFixed(1);
}

/** Milliseconds until daily limits reset (midnight UTC). */
export function untilReset(now = new Date()): number {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime();
}

/** The reset moment in the reader's own time zone. */
export function resetTime(now = new Date()): string {
  return new Date(now.getTime() + untilReset(now)).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export interface Block { title: string; detail: string }

/** Why a new PDF cannot be accepted right now, in the order the API checks. */
export function uploadBlock(usage: Usage | undefined): Block | null {
  if (!usage) return null;
  if (usage.used.pending >= usage.limits.pending) {
    return { title: "A PDF is still processing", detail: "You can add the next one when it finishes. Follow its progress in the library." };
  }
  if (!left(usage, "documents")) {
    return { title: `Your library holds ${plural(usage.limits.documents, "PDF")}`, detail: "Delete one you no longer need to make room." };
  }
  if (!left(usage, "source_bytes") || !left(usage, "pages")) {
    return { title: "Your library is full", detail: "Delete a PDF to free space, then upload this one." };
  }
  if (!left(usage, "uploads")) {
    return { title: "No uploads left today", detail: `You get ${usage.limits.uploads} a day. They reset at ${resetTime()}.` };
  }
  return null;
}
