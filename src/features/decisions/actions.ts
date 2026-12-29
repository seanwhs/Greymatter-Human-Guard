"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth/guards";
import { decisionCreateSchema, decisionUpdateSchema, formatZodIssues } from "@/lib/validation/schemas";
import { createDecision, updateDecision } from "./service";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; errors?: Record<string, string>; message?: string };

export async function createDecisionAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireSession();
    const parsed = decisionCreateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, errors: formatZodIssues(parsed.error) };
    }
    const { id } = await createDecision(session, parsed.data);
    revalidatePath("/decisions");
    revalidatePath("/dashboard");
    return { ok: true, data: { id } };
  } catch (error) {
    return { ok: false, message: userMessage(error) };
  }
}

export async function updateDecisionAction(
  id: string,
  input: unknown,
): Promise<ActionResult> {
  try {
    const session = await requireSession();
    const parsed = decisionUpdateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, errors: formatZodIssues(parsed.error) };
    }
    await updateDecision(session, id, parsed.data);
    revalidatePath("/decisions");
    revalidatePath(`/decisions/${id}`);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: userMessage(error) };
  }
}

function userMessage(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "AuthConfigError") return error.message;
    if (error.message === "Not found") return "That decision could not be found.";
    return "Something went wrong saving the decision. Please try again.";
  }
  return "Something went wrong. Please try again.";
}
