import { PageHeader } from "@/components/shared/page-header";
import { DecisionWizard } from "@/components/decisions/decision-wizard";

export const metadata = { title: "New decision verification" };

export default function NewDecisionPage() {
  return (
    <>
      <PageHeader
        title="Decision Verification Assistant"
        description="Record an AI-assisted decision and the verification you performed. Steps 1–6 capture the recommendation, your checks, your decision and your reasoning."
      />
      <DecisionWizard />
    </>
  );
}
