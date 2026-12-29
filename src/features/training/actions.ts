"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { trainingSessionSchema } from "@/lib/validation/schemas";
import { submitTrainingSession } from "./service";

export type TrainingActionResult =
  | { ok: true; score: number; scenarioTitle: string; explanation: string; correctDecision: string }
  | { ok: false; message?: string };

export async function submitTrainingAction(input: unknown): Promise<TrainingActionResult> {
  try {
    const session = await requireSession();
    const parsed = trainingSessionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Invalid submission." };
    }
    const result = await submitTrainingSession(session, parsed.data);
    revalidatePath("/training");
    revalidatePath("/dashboard");
    return { ok: true, ...result };
  } catch {
    return { ok: false, message: "Could not save the training session. Please try again." };
  }
}
