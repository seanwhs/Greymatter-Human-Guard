"use client";

import { useState } from "react";
import { contactFormSchema } from "@/lib/validation/schemas";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function ContactPage() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = contactFormSchema.safeParse({
      name: form.get("name"),
      email: form.get("email"),
      message: form.get("message"),
    });
    if (!parsed.success) {
      const out: Record<string, string> = {};
      for (const i of parsed.error.issues) out[i.path.join(".")] = i.message;
      setErrors(out);
      return;
    }
    setErrors({});
    setSending(true);
    // Delivery integration point: connect an email provider or CRM here.
    await new Promise((r) => setTimeout(r, 400));
    setSending(false);
    toast.success("Message validated and ready to send", {
      description:
        "Email delivery is not yet wired in this release — see the roadmap in the README.",
    });
    e.currentTarget.reset();
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-3xl font-bold tracking-tight">Contact</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        Questions about the platform, research citations, or organizational deployment? Send a
        note. (This form validates input; delivery integration is a documented extension point.)
      </p>
      <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
        <Field data-invalid={errors.name ? "true" : undefined}>
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <Input id="name" name="name" required />
          {errors.name ? <FieldError>{errors.name}</FieldError> : null}
        </Field>
        <Field data-invalid={errors.email ? "true" : undefined}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" name="email" type="email" required />
          {errors.email ? <FieldError>{errors.email}</FieldError> : null}
        </Field>
        <Field data-invalid={errors.message ? "true" : undefined}>
          <FieldLabel htmlFor="message">Message</FieldLabel>
          <Textarea id="message" name="message" rows={5} required />
          {errors.message ? <FieldError>{errors.message}</FieldError> : null}
        </Field>
        <Button type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send message"}
        </Button>
      </form>
    </div>
  );
}
