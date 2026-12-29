"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { createDecisionAction } from "@/features/decisions/actions";
import { CHECKLIST_LABELS, CHECKLIST_ORDER } from "@/features/decisions/checklist";
import { DECISION_CATEGORIES, DECISION_IMPACTS, HUMAN_DECISIONS } from "@/lib/validation/schemas";

const STEPS = ["Decision", "AI recommendation", "Verification checklist", "Human decision", "Review & save"];

interface FormState {
  decisionTitle: string;
  decisionDescription: string;
  decisionCategory: string;
  decisionImpact: string;
  aiSystemName: string;
  decisionDate: string;
  aiRecommendation: string;
  aiExplanation: string;
  aiConfidence: number | null;
  supportingEvidence: string;
  sources: string;
  verificationChecklist: Record<(typeof CHECKLIST_ORDER)[number], boolean> & { notes: string };
  humanDecision: string;
  humanReasoning: string;
}

const initial: FormState = {
  decisionTitle: "",
  decisionDescription: "",
  decisionCategory: "other",
  decisionImpact: "medium",
  aiSystemName: "",
  decisionDate: new Date().toISOString().slice(0, 10),
  aiRecommendation: "",
  aiExplanation: "",
  aiConfidence: null,
  supportingEvidence: "",
  sources: "",
  verificationChecklist: {
    independentlyReviewed: false,
    evidenceChecked: false,
    alternativesConsidered: false,
    missingInformationIdentified: false,
    contradictoryEvidenceConsidered: false,
    consequencesEvaluated: false,
    expertiseConsulted: false,
    notes: "",
  },
  humanDecision: "",
  humanReasoning: "",
};

export function DecisionWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(initial);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setCheck = (key: keyof FormState["verificationChecklist"], value: boolean | string) =>
    setForm((f) => ({
      ...f,
      verificationChecklist: { ...f.verificationChecklist, [key]: value },
    }));

  function validateStep(s: number): boolean {
    const errs: Record<string, string> = {};
    if (s === 0) {
      if (form.decisionTitle.trim().length < 3) errs.decisionTitle = "Title must be at least 3 characters";
      if (form.decisionDescription.trim().length < 10)
        errs.decisionDescription = "Describe the decision (10–10,000 characters)";
    }
    if (s === 1) {
      if (form.aiRecommendation.trim().length < 1) errs.aiRecommendation = "Record the AI recommendation";
    }
    if (s === 3) {
      if (!HUMAN_DECISIONS.includes(form.humanDecision as never)) errs.humanDecision = "Choose your decision";
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  function next() {
    if (validateStep(step)) setStep((s) => Math.min(s + 1, STEPS.length - 1));
  }
  function back() {
    setStep((s) => Math.max(s - 1, 0));
  }

  async function save() {
    if (!validateStep(0) || !validateStep(1) || !validateStep(3)) {
      setStep(0);
      return;
    }
    setSaving(true);
    const result = await createDecisionAction({
      ...form,
      aiSystemName: form.aiSystemName || undefined,
      aiConfidence: form.aiConfidence ?? undefined,
      verificationChecklist: form.verificationChecklist,
    });
    setSaving(false);
    if (result.ok) {
      toast.success("Decision saved", { description: "Your verification record is searchable in Decision History." });
      router.push(`/decisions/${result.data!.id}`);
    } else {
      setFieldErrors(result.errors ?? {});
      toast.error(result.message ?? "Could not save the decision");
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </CardTitle>
          <span className="text-xs text-muted-foreground">{Math.round(((step + 1) / STEPS.length) * 100)}%</span>
        </div>
        <Progress value={((step + 1) / STEPS.length) * 100} className="mt-3" />
      </CardHeader>
      <CardContent className="space-y-5">
        {step === 0 && (
          <>
            <Field data-invalid={fieldErrors.decisionTitle ? "true" : undefined}>
              <FieldLabel htmlFor="dw-title">Decision title</FieldLabel>
              <Input id="dw-title" value={form.decisionTitle} onChange={(e) => set("decisionTitle", e.target.value)} placeholder="e.g. Approve vendor security assessment" />
              {fieldErrors.decisionTitle ? <FieldError>{fieldErrors.decisionTitle}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel>Category</FieldLabel>
              <Select value={form.decisionCategory} onValueChange={(v) => set("decisionCategory", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DECISION_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field data-invalid={fieldErrors.decisionDescription ? "true" : undefined}>
              <FieldLabel htmlFor="dw-desc">Decision description</FieldLabel>
              <Textarea id="dw-desc" rows={4} value={form.decisionDescription} onChange={(e) => set("decisionDescription", e.target.value)} placeholder="What needs to be decided, and in what context?" />
              {fieldErrors.decisionDescription ? <FieldError>{fieldErrors.decisionDescription}</FieldError> : null}
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field>
                <FieldLabel>Impact</FieldLabel>
                <Select value={form.decisionImpact} onValueChange={(v) => set("decisionImpact", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DECISION_IMPACTS.map((c) => (
                      <SelectItem key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="dw-system">AI system / tool (optional)</FieldLabel>
                <Input id="dw-system" value={form.aiSystemName} onChange={(e) => set("aiSystemName", e.target.value)} />
              </Field>
              <Field>
                <FieldLabel htmlFor="dw-date">Decision date</FieldLabel>
                <Input id="dw-date" type="date" value={form.decisionDate} onChange={(e) => set("decisionDate", e.target.value)} />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <Field data-invalid={fieldErrors.aiRecommendation ? "true" : undefined}>
              <FieldLabel htmlFor="dw-rec">AI recommendation</FieldLabel>
              <Textarea id="dw-rec" rows={4} value={form.aiRecommendation} onChange={(e) => set("aiRecommendation", e.target.value)} placeholder="What did the AI recommend, in its own words?" />
              {fieldErrors.aiRecommendation ? <FieldError>{fieldErrors.aiRecommendation}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="dw-expl">AI explanation (optional)</FieldLabel>
              <Textarea id="dw-expl" rows={3} value={form.aiExplanation} onChange={(e) => set("aiExplanation", e.target.value)} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field>
                <FieldLabel>AI confidence, if available: {form.aiConfidence ?? "—"}</FieldLabel>
                <Slider
                  min={0} max={100} step={1}
                  value={[form.aiConfidence ?? 50]}
                  onValueChange={(v) => set("aiConfidence", v[0])}
                />
                <p className="text-xs text-muted-foreground">Confidence is a display value, not evidence.</p>
              </Field>
              <Field>
                <FieldLabel htmlFor="dw-src">Sources / references (optional)</FieldLabel>
                <Input id="dw-src" value={form.sources} onChange={(e) => set("sources", e.target.value)} placeholder="Comma-separated links or citations" />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="dw-ev">Supporting evidence provided (optional)</FieldLabel>
              <Textarea id="dw-ev" rows={3} value={form.supportingEvidence} onChange={(e) => set("supportingEvidence", e.target.value)} />
            </Field>
          </>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Record the verification activities you performed. A completed checklist documents
              that verification happened — it does not prove the decision was correct.
            </p>
            {CHECKLIST_ORDER.map((k) => (
              <label key={k} className="flex items-start gap-3 rounded-lg border p-4">
                <Checkbox
                  checked={form.verificationChecklist[k]}
                  onCheckedChange={(v) => setCheck(k, v === true)}
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-medium">{CHECKLIST_LABELS[k].label}</span>
                  <span className="block text-xs text-muted-foreground">{CHECKLIST_LABELS[k].help}</span>
                </span>
              </label>
            ))}
            <Field>
              <FieldLabel htmlFor="dw-notes">Checklist notes (optional)</FieldLabel>
              <Textarea id="dw-notes" rows={2} value={form.verificationChecklist.notes} onChange={(e) => setCheck("notes", e.target.value)} />
            </Field>
          </div>
        )}

        {step === 3 && (
          <>
            <Field data-invalid={fieldErrors.humanDecision ? "true" : undefined}>
              <FieldLabel>Your decision</FieldLabel>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {HUMAN_DECISIONS.map((d) => (
                  <label
                    key={d}
                    className={`cursor-pointer rounded-lg border p-3 text-center text-sm capitalize transition-colors ${
                      form.humanDecision === d ? "border-primary bg-primary/5 font-medium" : "hover:bg-accent"
                    }`}
                  >
                    <input
                      type="radio"
                      name="humanDecision"
                      value={d}
                      className="sr-only"
                      checked={form.humanDecision === d}
                      onChange={() => set("humanDecision", d)}
                    />
                    {d}
                  </label>
                ))}
              </div>
              {fieldErrors.humanDecision ? <FieldError>{fieldErrors.humanDecision}</FieldError> : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="dw-reason">Human reasoning</FieldLabel>
              <Textarea id="dw-reason" rows={5} value={form.humanReasoning} onChange={(e) => set("humanReasoning", e.target.value)} placeholder="Why did you decide this? The 'why' is what makes this record reviewable later." />
              <p className="text-xs text-muted-foreground">
                Knowing you must justify a decision measurably reduces automation bias (Skitka et al., 1999).
              </p>
            </Field>
          </>
        )}

        {step === 4 && (
          <dl className="space-y-3 text-sm">
            {[
              ["Title", form.decisionTitle],
              ["Category", form.decisionCategory],
              ["Impact", form.decisionImpact],
              ["AI system", form.aiSystemName || "—"],
              ["Date", form.decisionDate],
              ["AI recommendation", form.aiRecommendation],
              ["Verification steps completed", `${CHECKLIST_ORDER.filter((k) => form.verificationChecklist[k]).length} of 7`],
              ["Your decision", form.humanDecision || "—"],
              ["Reasoning", form.humanReasoning || "—"],
            ].map(([k, v]) => (
              <div key={k as string} className="grid gap-1 sm:grid-cols-3">
                <dt className="font-medium text-muted-foreground">{k}</dt>
                <dd className="sm:col-span-2 whitespace-pre-wrap">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
      <CardFooter className="justify-between">
        <Button variant="outline" onClick={back} disabled={step === 0 || saving}>Back</Button>
        {step < STEPS.length - 1 ? (
          <Button onClick={next}>Continue</Button>
        ) : (
          <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save decision"}</Button>
        )}
      </CardFooter>
    </Card>
  );
}
