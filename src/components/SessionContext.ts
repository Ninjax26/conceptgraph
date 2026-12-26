import { createContext, useContext } from "react";

type Counts = Record<"documents" | "courses" | "source_bytes" | "questions" | "uploads" | "pending", number>;
export type Usage = { used: Counts; limits: Counts };

export interface ReviewerSession {
  usage?: Usage;
  email?: string;
  /** True when the API requires a verified session. */
  protectionEnabled: boolean;
  endSession: () => void;
}

export const SessionContext = createContext<ReviewerSession>({ protectionEnabled: false, endSession: () => undefined });

export const useReviewerSession = (): ReviewerSession => useContext(SessionContext);
