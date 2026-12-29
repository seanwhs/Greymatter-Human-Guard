/**
 * Pure helpers extracted from the decision service for unit testing without
 * server-only imports.
 */
import { CHECKLIST_ORDER } from "./checklist";

export function deriveVerificationStatusFromCounts(stepsCompleted: number): string {
  if (stepsCompleted >= CHECKLIST_ORDER.length) return "verified";
  if (stepsCompleted > 0) return "partially_verified";
  return "unverified";
}

export const deriveVerificationStatusSafe = deriveVerificationStatusFromCounts;
