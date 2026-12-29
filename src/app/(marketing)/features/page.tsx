import Link from "next/link";
import { PageHeaderHero } from "@/components/site/page-hero";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Features" };

const FEATURES = [
  {
    title: "Decision Verification Assistant",
    body: "A guided six-step workflow: describe the decision, record the AI recommendation, complete a seven-point verification checklist, record your human decision and reasoning, and save it to a searchable history with export.",
  },
  {
    title: "Automation-bias risk indicators",
    body: "Transparent indicators computed from documented verification activity — verification coverage, acceptance-without-verification, reasoning coverage, contradictory-evidence practice, high-impact review and independent evidence. Small samples are reported as insufficient data.",
  },
  {
    title: "Calibration Lab",
    body: "Bayesian probability exercises with natural frequencies, likelihood-ratio updates, Brier scores and expected calibration error — the math is unit-tested, and both probability and frequency formats are shown.",
  },
  {
    title: "Learning pathways",
    body: "Beginner, intermediate and advanced modules with progress tracking, from 'what automation bias is' to designing organizational oversight processes.",
  },
  {
    title: "Case Files & Evidence Library",
    body: "Documented incidents (aviation, healthcare, legal, operations) and a curated research library with full citations — real references, no invented studies.",
  },
  {
    title: "Assessments & training scenarios",
    body: "Knowledge assessments graded server-side from question banks, plus scenario-based training games with structured feedback. Scores persist to your history.",
  },
  {
    title: "Organization dashboard",
    body: "Aggregate process metrics for your organization — members, active users, decisions, verification coverage, training and assessment activity — with strict tenant isolation. Member decision details stay private to their owners.",
  },
  {
    title: "Security by design",
    body: "Clerk-managed identity, server-side authorization on every route and action, organization-level isolation, Zod validation of all input, audit logging, and fail-closed configuration (no demo bypass of user data).",
  },
];

export default function FeaturesPage() {
  return (
    <>
      <PageHeaderHero
        eyebrow="Features"
        title="Everything needed to practice — and measure — human oversight"
        lede="A modular platform: learn, verify, record, and improve, with organizational visibility where it is appropriate."
      />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
        {FEATURES.map((f) => (
          <Card key={f.title}>
            <CardHeader>
              <CardTitle className="text-lg">{f.title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">{f.body}</CardContent>
          </Card>
        ))}
      </div>
      <div className="border-t py-10 text-center">
        <Button asChild>
          <Link href="/sign-up">Create your account</Link>
        </Button>
      </div>
    </>
  );
}
