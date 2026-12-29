"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { submitAssessmentAction } from "@/features/assessments/actions";

/** Client-safe question: no correct answers shipped to the browser. */
export interface ClientQuestion {
  id: string;
  prompt: string;
  options: string[];
}

interface Result {
  score: number;
  total: number;
  passed: boolean;
  details: Array<{ questionId: string; correct: boolean; explanation: string }>;
}

export function AssessmentRunner({
  bankId,
  title,
  questions,
  passMark,
}: {
  bankId: string;
  title: string;
  questions: ClientQuestion[];
  passMark: number;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [pending, startTransition] = useTransition();

  const answeredCount = Object.keys(answers).length;

  function submit() {
    startTransition(async () => {
      const payload = {
        assessmentType: bankId,
        answers: questions.map((q) => ({ questionId: q.id, selected: answers[q.id] ?? "" })),
      };
      const res = await submitAssessmentAction(payload);
      if (res.ok) {
        setResult({ score: res.score, total: res.total, passed: res.passed, details: res.details as Result["details"] });
        toast.success(`Scored ${res.score}/${res.total}`);
        router.refresh();
      } else {
        toast.error(res.message ?? "Submission failed");
      }
    });
  }

  if (result) {
    const detailFor = (qid: string) => result.details.find((d) => d.questionId === qid);
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <CardTitle className="text-base">Result: {result.score}/{result.total}</CardTitle>
            <Badge variant={result.passed ? "default" : "destructive"}>
              {result.passed ? "Passed" : `Not passed (pass mark ${Math.round(passMark * 100)}%)`}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Graded server-side against the question bank. Every attempt is saved to your history.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {questions.map((q) => {
            const d = detailFor(q.id);
            return (
              <div key={q.id} className="rounded-lg border p-4 text-sm">
                <p className="font-medium">{q.prompt}</p>
                <p className={d?.correct ? "mt-2 text-emerald-600" : "mt-2 text-red-600"}>
                  {d?.correct ? "✓ Correct" : "✗ Incorrect"}
                </p>
                <p className="mt-2 text-muted-foreground">{d?.explanation}</p>
              </div>
            );
          })}
          <Button variant="outline" onClick={() => { setResult(null); setAnswers({}); }}>
            Retake assessment
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <Progress value={(answeredCount / questions.length) * 100} />
        <p className="text-xs text-muted-foreground">{answeredCount} of {questions.length} answered</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {questions.map((q, i) => (
          <div key={q.id} className="rounded-lg border p-4">
            <p className="mb-3 text-sm font-medium">
              <span className="mr-2 text-muted-foreground">{i + 1}.</span>
              {q.prompt}
            </p>
            <RadioGroup
              value={answers[q.id] ?? ""}
              onValueChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
            >
              {q.options.map((opt, j) => (
                <Label key={j} className="flex items-start gap-3 rounded-md border p-3 text-sm font-normal">
                  <RadioGroupItem value={opt} className="mt-0.5" />
                  {opt}
                </Label>
              ))}
            </RadioGroup>
          </div>
        ))}
        <Button onClick={submit} disabled={pending || answeredCount < questions.length}>
          {pending ? "Submitting…" : "Submit for grading"}
        </Button>
      </CardContent>
    </Card>
  );
}
