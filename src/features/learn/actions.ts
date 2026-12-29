"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { progressUpdateSchema } from "@/lib/validation/schemas";
import { upsertProgress } from "./service";

export type ProgressActionResult =
  | { ok: true; completionStatus: string }
  | { ok: false; message?: string };

export async function updateProgressAction(input: unknown): Promise<ProgressActionResult> {
  try {
    const session = await requireSession();
    const parsed = progressUpdateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, message: "Invalid progress update." };
    }
    const result = await upsertProgress(session, parsed.data.moduleId, parsed.data.progressPercentage);
    revalidatePath("/learn");
    revalidatePath(`/learn/${parsed.data.moduleId}`);
    revalidatePath("/dashboard");
    return { ok: true, completionStatus: result.completionStatus };
  } catch {
    return { ok: false, message: "Could not save progress. Please try again." };
  }
}
