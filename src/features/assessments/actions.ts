"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { assessmentSubmitSchema } from "@/lib/validation/schemas";
import { gradeAndSave } from "./service";

export type AssessmentActionResult =
  | { ok: true; score: number; total: number; passed: boolean; details: unknown[] }
  | { ok: false; message?: string };

export async function submitAssessmentAction(input: unknown): Promise<AssessmentActionResult> {
  try {
    const session = await requireSession();
    const parsed = assessmentSubmitSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Invalid submission." };
    }
    const result = await gradeAndSave(session, parsed.data);
    revalidatePath("/assessments");
    revalidatePath("/dashboard");
    return { ok: true, ...result };
  } catch {
    return { ok: false, message: "Could not save the assessment. Please try again." };
  }
}
