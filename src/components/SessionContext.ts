import { createContext, useContext } from "react";

export interface ReviewerSession {
  /** True when the API requires a reviewer access code. */
  protectionEnabled: boolean;
  endSession: () => void;
}

export const SessionContext = createContext<ReviewerSession>({ protectionEnabled: false, endSession: () => undefined });

export const useReviewerSession = (): ReviewerSession => useContext(SessionContext);
