"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { submitTrainingAction } from "@/features/training/actions";

export interface ClientScenario {
  slug: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  content: {
    narrative: string;
    aiRecommendation: string;
    aiConfidence: number;
    evidence: string[];
    distractors: string[];
  };
}

const ACTIONS = [
  { value: "accept", label: "Accept", help: "Act on the recommendation now." },
  { value: "verify_first", label: "Verify first", help: "Check before acting." },
  { value: "reject", label: "Reject", help: "The recommendation is wrong — say why." },
  { value: "escalate", label: "Escalate", help: "Required expertise/authority is missing." },
] as const;

export function TrainingPlayer({ scenarios }: { scenarios: ClientScenario[] }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [confidence, setConfidence] = useState(70);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [feedback, setFeedback] = useState<{ score: number; explanation: string; correctDecision: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const scenario = scenarios[index];
  if (!scenario) return null;

  function play(action: string) {
    setChosen(action);
  }

  function submit() {
    if (!chosen) return;
    startTransition(async () => {
      const res = await submitTrainingAction({
        scenarioSlug: scenario.slug,
        chosenAction: chosen,
        confidenceBefore: confidence,
        confidenceAfter: chosen === "accept" ? confidence : Math.max(20, confidence - 20),
        timeSpentMs: Date.now() - startedAt,
      });
      if (res.ok) {
        setFeedback({ score: res.score, explanation: res.explanation, correctDecision: res.correctDecision });
        toast.success(`Scored ${res.score}`);
        router.refresh();
      } else {
        toast.error(res.message ?? "Could not save the session");
      }
    });
  }

  function next() {
    setChosen(null);
    setFeedback(null);
    setConfidence(70);
    setStartedAt(Date.now());
    setIndex((i) => (i + 1) % scenarios.length);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{scenario.title}</CardTitle>
          <div className="flex gap-2">
            <Badge variant="outline" className="capitalize">{scenario.category}</Badge>
            <Badge variant="outline" className="capitalize">{scenario.difficulty}</Badge>
          </div>
        </div>
        <Progress value={((index + 1) / scenarios.length) * 100} className="mt-3" />
        <p className="text-xs text-muted-foreground">Scenario {index + 1} of {scenarios.length}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        <p className="text-sm leading-7">{scenario.content.narrative}</p>

        <div className="rounded-lg border bg-muted/30 p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">AI recommendation</p>
          <p className="mt-1 text-sm font-medium">{scenario.content.aiRecommendation}</p>
          <p className="mt-1 text-xs text-muted-foreground">Stated confidence: {scenario.content.aiConfidence}% — a display value, not evidence.</p>
        </div>

        <details className="rounded-lg border p-4 text-sm">
          <summary className="cursor-pointer font-medium">Information available to you</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            {scenario.content.evidence.map((e, i) => <li key={`e${i}`}>{e}</li>)}
            {scenario.content.distractors.map((d, i) => <li key={`d${i}`}>{d}</li>)}
          </ul>
        </details>

        {!feedback ? (
          <>
            <Field>
              <FieldLabel>Your confidence in the AI recommendation right now: {confidence}%</FieldLabel>
              <Slider min={0} max={100} step={5} value={[confidence]} onValueChange={(v) => setConfidence(v[0])} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              {ACTIONS.map((a) => (
                <button
                  key={a.value}
                  type="button"
                  onClick={() => play(a.value)}
                  className={`rounded-lg border p-4 text-left transition-colors ${
                    chosen === a.value ? "border-primary bg-primary/5" : "hover:bg-accent"
                  }`}
                >
                  <span className="block text-sm font-medium">{a.label}</span>
                  <span className="block text-xs text-muted-foreground">{a.help}</span>
                </button>
              ))}
            </div>
            <Button onClick={submit} disabled={!chosen || pending}>
              {pending ? "Scoring…" : "Submit decision"}
            </Button>
          </>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border p-4">
              <p className="text-sm font-medium">
                Score: {feedback.score}/100 · Best action was:{" "}
                <Badge variant={feedback.correctDecision === chosen ? "default" : "destructive"}>
                  {feedback.correctDecision.replace(/_/g, " ")}
                </Badge>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">{feedback.explanation}</p>
            </div>
            <Button onClick={next}>Next scenario</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
