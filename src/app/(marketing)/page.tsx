import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  Compass,
  LineChart,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b bg-gradient-to-b from-primary/5 to-background">
        <div className="mx-auto max-w-6xl px-4 py-24 text-center">
          <Badge variant="outline" className="mb-6">AI decision safety · Human oversight</Badge>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight md:text-5xl">
            Think independently. Verify AI. Make better decisions.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            GREYMATTER HUMANGUARD AI helps individuals and organizations keep meaningful human
            oversight of AI-assisted decisions — learn the research, verify recommendations with
            a structured workflow, and measure verification practice where it matters.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <Link href="/sign-up">Start learning free</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/how-it-works">
                See how it works <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20">
        <div className="grid gap-6 md:grid-cols-3">
          <Card>
            <CardHeader>
              <Compass className="size-6 text-primary" aria-hidden />
              <CardTitle className="mt-2">Learn the failure mode</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Structured learning pathways on automation bias, trust calibration and Bayesian
              updating — grounded in published human-factors research, with case files from
              documented incidents.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <ClipboardCheck className="size-6 text-primary" aria-hidden />
              <CardTitle className="mt-2">Verify before you decide</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              A six-step verification assistant records how you checked an AI recommendation —
              evidence, alternatives, contradictions — so oversight is documented, not assumed.
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <LineChart className="size-6 text-primary" aria-hidden />
              <CardTitle className="mt-2">Measure the practice</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              Transparent, evidence-based indicators describe verification activity over time —
              for you and, with strict isolation, across your organization.
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="border-y bg-muted/30">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-2">
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold tracking-tight">
              What the platform measures — and what it deliberately does not
            </h2>
            <p className="text-sm text-muted-foreground">
              Indicators are computed from documented verification activity: completed checklists,
              recorded reasoning, attached evidence. They describe workflow patterns in a time
              window. Acceptance rate alone is never treated as bias, small samples are reported
              as &ldquo;not enough data&rdquo;, and no indicator diagnoses a person.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, label: "Observed behaviour, clearly separated from inferred risk" },
              { icon: Users, label: "Organization dashboards with strict data isolation" },
              { icon: ClipboardCheck, label: "Documented verification, searchable history, CSV export" },
              { icon: Compass, label: "Calibration Lab with verified Bayesian math" },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-start gap-3 rounded-lg border bg-background p-4">
                <Icon className="mt-0.5 size-5 text-primary" aria-hidden />
                <p className="text-sm">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">
          AI-assisted decisions deserve documented human oversight
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground">
          Create an account to access the learning pathways, case files, Calibration Lab,
          assessments, training scenarios and the decision verification assistant.
        </p>
        <Button asChild size="lg" className="mt-8">
          <Link href="/sign-up">
            Create your account <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </section>
    </>
  );
}
