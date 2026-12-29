"use client";

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  bayesPosterior,
  brierScore,
  calibrationCurve,
  expectedCalibrationError,
} from "@/lib/calibration/bayes";

/* ------------------------------------------------------- Bayes exercise */

const BAYES_EXERCISES = [
  {
    id: "mammography",
    title: "The screening test",
    setup:
      "A condition affects 1 in 100 people (prior = 1%). A test detects it 80% of the time when present (sensitivity = 80%) but also fires on 9.6% of healthy people (false-positive rate = 9.6%).",
    prior: 0.01,
    sensitivity: 0.8,
    falsePositiveRate: 0.096,
    takeaway:
      "About 80 true positives vs 950 false positives per 10,000 tested — a positive result means roughly 7.8%, not 80%. Rare things stay rare until evidence is strong.",
  },
  {
    id: "strong-evidence",
    title: "Strong evidence, low prior",
    setup:
      "A claim is unlikely at the start (prior = 5%). New evidence is strong: 90% sensitivity, 1% false-positive rate (likelihood ratio = 90).",
    prior: 0.05,
    sensitivity: 0.9,
    falsePositiveRate: 0.01,
    takeaway:
      "Strong evidence moves a 5% belief to roughly 83%. Note how much more a strong LR moves low priors — and how the same evidence would move a 50% prior to 98.9%.",
  },
  {
    id: "weak-evidence",
    title: "Weak evidence",
    setup:
      "Prior = 50%. Evidence is weak: 55% sensitivity, 45% false-positive rate (likelihood ratio ≈ 1.22).",
    prior: 0.5,
    sensitivity: 0.55,
    falsePositiveRate: 0.45,
    takeaway:
      "Weak evidence barely moves a belief (50% → 55%). If a tool's output leaves you near where you started, it contributed little — the 'AI said so' framing added no information.",
  },
];

function BayesExercise({ ex }: { ex: (typeof BAYES_EXERCISES)[number] }) {
  const [guess, setGuess] = useState<string>("");
  const [revealed, setRevealed] = useState(false);

  const result = useMemo(
    () => bayesPosterior(ex),
    [ex],
  );
  const posteriorPct = Math.round(result.posterior * 1000) / 10;
  const guessNum = Number(guess);
  const validGuess = guess !== "" && Number.isFinite(guessNum) && guessNum >= 0 && guessNum <= 100;
  const diff = validGuess ? Math.round((guessNum - posteriorPct) * 10) / 10 : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{ex.title}</CardTitle>
        <p className="text-sm text-muted-foreground">{ex.setup}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field>
          <FieldLabel htmlFor={`guess-${ex.id}`}>
            Your estimate: probability the condition is present after a positive test (%)
          </FieldLabel>
          <Input
            id={`guess-${ex.id}`}
            type="number"
            min={0}
            max={100}
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="0–100"
          />
        </Field>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setRevealed(true)} disabled={revealed}>
            Reveal answer
          </Button>
          {revealed ? (
            <Button variant="ghost" size="sm" onClick={() => { setRevealed(false); setGuess(""); }}>
              Reset
            </Button>
          ) : null}
        </div>
        {revealed ? (
          <div className="space-y-3">
            <Alert>
              <AlertTitle>
                Posterior probability ≈ {posteriorPct}%
                {diff !== null ? ` (your guess was off by ${Math.abs(diff)} points)` : ""}
              </AlertTitle>
              <AlertDescription>{ex.takeaway}</AlertDescription>
            </Alert>
            <div className="rounded-lg border p-4 text-sm">
              <p className="font-medium">Natural frequencies (per 10,000)</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                <li>True positives: {Math.round(result.frequencies.truePositives)}</li>
                <li>False positives: {Math.round(result.frequencies.falsePositives)}</li>
                <li>All positive results: {Math.round(result.frequencies.positiveResults)}</li>
                <li>Posterior = true positives ÷ all positives = {posteriorPct}%</li>
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Likelihood ratio (sensitivity ÷ false-positive rate) = {result.likelihoodRatio.toFixed(2)}.
                Odds form: posterior odds = prior odds × {result.likelihoodRatio.toFixed(2)}.
              </p>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* --------------------------------------------- Confidence calibration -- */

const CONFIDENCE_QUESTIONS = [
  { id: "q1", prompt: "The Eiffel Tower was completed before 1890.", answer: true },
  { id: "q2", prompt: "The Pacific Ocean is larger than the Atlantic and Indian Oceans combined.", answer: true },
  { id: "q3", prompt: "Sound travels faster in air than in water.", answer: false },
  { id: "q4", prompt: "The Great Barrier Reef is visible from low Earth orbit without magnification.", answer: true },
  { id: "q5", prompt: "Bananas are botanically classified as berries.", answer: true },
  { id: "q6", prompt: "Mount Kilimanjaro is the highest peak in Africa's Rift Valley.", answer: false },
] as const;

function CalibrationExercise() {
  const [answers, setAnswers] = useState<Record<string, { choice: boolean | null; confidence: number }>>(
    () => Object.fromEntries(CONFIDENCE_QUESTIONS.map((q) => [q.id, { choice: null, confidence: 50 }])),
  );
  const [scored, setScored] = useState(false);

  const pairs = useMemo(
    () =>
      CONFIDENCE_QUESTIONS.filter((q) => answers[q.id].choice !== null).map((q) => ({
        stated: answers[q.id].confidence,
        outcome: (answers[q.id].choice === q.answer ? 1 : 0) as 0 | 1,
      })),
    [answers],
  );

  const brier = pairs.length >= 2 ? brierScore(pairs) : null;
  const ece = pairs.length >= 2 ? expectedCalibrationError(pairs) : null;
  const curve = pairs.length >= 2 ? calibrationCurve(pairs) : [];
  const answered = pairs.length;

  function setChoice(id: string, choice: boolean) {
    setAnswers((a) => ({ ...a, [id]: { ...a[id], choice } }));
    setScored(false);
  }
  function setConf(id: string, conf: number) {
    setAnswers((a) => ({ ...a, [id]: { ...a[id], confidence: conf } }));
    setScored(false);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Confidence calibration</CardTitle>
        <p className="text-sm text-muted-foreground">
          Answer six general-knowledge statements and state your confidence for each. The lab
          computes your Brier score and expected calibration error — honest &ldquo;70%&rdquo; answers beat
          confident guesses.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {CONFIDENCE_QUESTIONS.map((q) => (
          <div key={q.id} className="space-y-3 rounded-lg border p-4">
            <p className="text-sm font-medium">{q.prompt}</p>
            <div className="flex gap-2">
              {([true, false] as const).map((choice) => (
                <Button
                  key={String(choice)}
                  size="sm"
                  variant={answers[q.id].choice === choice ? "default" : "outline"}
                  onClick={() => setChoice(q.id, choice)}
                >
                  {choice ? "True" : "False"}
                </Button>
              ))}
            </div>
            <Field>
              <FieldLabel htmlFor={`conf-${q.id}`}>
                Confidence: {answers[q.id].confidence}%
              </FieldLabel>
              <Slider
                id={`conf-${q.id}`}
                min={50}
                max={100}
                step={1}
                value={[answers[q.id].confidence]}
                onValueChange={(v) => setConf(q.id, v[0])}
              />
              <p className="text-xs text-muted-foreground">
                50% = guessing. 100% = certain. Calibrated confidence matches your hit rate.
              </p>
            </Field>
            {scored ? (
              <p className={`text-xs ${answers[q.id].choice === q.answer ? "text-emerald-600" : "text-red-600"}`}>
                {answers[q.id].choice === q.answer ? "Correct." : "Incorrect."}{" "}
                {q.id === "q1" && "Completed 1889."}
                {q.id === "q2" && "Pacific ≈ 165M km²; Atlantic + Indian ≈ 155M km²."}
                {q.id === "q3" && "Sound travels ~1480 m/s in water vs ~343 m/s in air."}
                {q.id === "q4" && "It is visible from orbit; astronauts have photographed it unaided."}
                {q.id === "q5" && "Botanically, bananas (and cucumbers) meet the berry definition."}
                {q.id === "q6" && "Kilimanjaro is not in the Rift Valley system; it stands on a separate base."}
              </p>
            ) : null}
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button onClick={() => setScored(true)} disabled={answered < 2}>
            Score my calibration
          </Button>
          {scored ? (
            <Button variant="ghost" onClick={() => setScored(false)}>Hide results</Button>
          ) : null}
        </div>
        {scored && brier !== null && ece !== null ? (
          <div className="space-y-3 rounded-lg border p-4 text-sm">
            <p>
              <span className="font-medium">Brier score:</span> {brier.toFixed(3)}{" "}
              <span className="text-muted-foreground">(0 = perfect, 1 = confidently wrong on average)</span>
            </p>
            <p>
              <span className="font-medium">Expected calibration error:</span> {(ece * 100).toFixed(1)}%{" "}
              <span className="text-muted-foreground">(gap between stated confidence and accuracy)</span>
            </p>
            <div>
              <p className="mb-2 font-medium">Reliability by confidence bin</p>
              <div className="space-y-1.5">
                {curve.map((b) => (
                  <div key={b.binStart} className="flex items-center gap-3 text-xs">
                    <span className="w-16 text-muted-foreground">{b.binStart}–{b.binEnd}%</span>
                    <div className="h-2 flex-1 rounded-full bg-muted">
                      <div
                        className="h-2 rounded-full bg-primary"
                        style={{ width: `${Math.min(100, b.observedAccuracy)}%` }}
                      />
                    </div>
                    <span className="w-28 text-right text-muted-foreground">
                      accuracy {Math.round(b.observedAccuracy)}% (n={b.count})
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              With six questions the bins are coarse — treat this as a demonstration of the
              method, not a measurement of you.
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ---------------------------------------------------------------- page */

export function CalibrationLab() {
  return (
    <Tabs defaultValue="bayes">
      <TabsList>
        <TabsTrigger value="bayes">Bayesian updating</TabsTrigger>
        <TabsTrigger value="confidence">Confidence calibration</TabsTrigger>
        <TabsTrigger value="about">Why this matters</TabsTrigger>
      </TabsList>
      <TabsContent value="bayes" className="mt-6 space-y-6">
        {BAYES_EXERCISES.map((ex) => <BayesExercise key={ex.id} ex={ex} />)}
      </TabsContent>
      <TabsContent value="confidence" className="mt-6">
        <CalibrationExercise />
      </TabsContent>
      <TabsContent value="about" className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Why calibration matters for AI oversight</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Automation bias is, at root, a calibration failure: the weight you give an AI
              recommendation exceeds what its actual track record supports. You cannot calibrate
              trust you cannot measure.
            </p>
            <p>
              The exercises here use the same primitives the platform&rsquo;s analytics use —
              likelihood ratios, Brier scores, calibration curves — so the numbers you practice
              with are the numbers your dashboards are built from. All formulas are implemented
              in <code className="rounded bg-muted px-1">src/lib/calibration/bayes.ts</code> and
              covered by unit tests.
            </p>
            <p>
              Gigerenzer &amp; Hoffrage (1995) showed that natural frequencies (counts, not
              percentages) dramatically improve Bayesian reasoning — every exercise shows both
              formats for exactly that reason.
            </p>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
