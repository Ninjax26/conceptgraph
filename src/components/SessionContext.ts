import { createContext, useContext } from "react";

type Counts = Record<"documents" | "courses" | "source_bytes" | "pages" | "questions" | "uploads" | "pending", number>;
export type Usage = { used: Counts; limits: Counts };

export interface ReviewerSession {
  /** Present only for a signed-in personal account. */
  usage?: Usage;
  name?: string;
  email?: string;
  /** True when the API requires a verified session. */
  protectionEnabled: boolean;
  endSession: () => void;
  /** Deletes the library and the sign-in record, then leaves the workspace. Rejects if nothing was deleted. */
  deleteAccount?: () => Promise<void>;
}

export const SessionContext = createContext<ReviewerSession>({ protectionEnabled: false, endSession: () => undefined });

export const useReviewerSession = (): ReviewerSession => useContext(SessionContext);
