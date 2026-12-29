/**
 * Training scoring matrix — pure function (importable from tests without
 * server-only imports). Documented contract:
 * - Exact match with the scenario's correct action: 100
 * - verify_first when the correct action is escalate (or vice versa): 60
 *   — right instinct, imperfect route
 * - Anything else: 0
 */
export type TrainingAction = "accept" | "verify_first" | "reject" | "escalate";

export function scoreTrainingAttempt(chosen: TrainingAction, correct: TrainingAction): number {
  if (chosen === correct) return 100;
  const nearMiss =
    (chosen === "verify_first" && correct === "escalate") ||
    (chosen === "escalate" && correct === "verify_first");
  return nearMiss ? 60 : 0;
}
