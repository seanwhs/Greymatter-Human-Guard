"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { updateProgressAction } from "@/features/learn/actions";

/** Marks a learning module as completed (persisted server-side). */
export function ModuleProgressButton({ moduleId, done }: { moduleId: string; done: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(done);

  function markComplete() {
    startTransition(async () => {
      const result = await updateProgressAction({ moduleId, progressPercentage: 100 });
      if (result.ok) {
        setSaved(true);
        toast.success("Module completed");
        router.refresh();
      } else {
        toast.error(result.message ?? "Could not save progress");
      }
    });
  }

  if (saved) {
    return (
      <Button variant="outline" disabled>
        ✓ Completed
      </Button>
    );
  }
  return (
    <Button onClick={markComplete} disabled={pending}>
      {pending ? "Saving…" : "Mark as complete"}
    </Button>
  );
}
