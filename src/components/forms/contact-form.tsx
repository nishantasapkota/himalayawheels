"use client";

import { CheckCircle2 } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { submitContactInquiryAction } from "@/app/(public)/contact/actions";
import { FieldError } from "@/components/forms/field-error";
import { FormInput } from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { type ContactInquiryInput, contactInquirySchema } from "@/server/validators/inquiry";

export function ContactForm() {
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<ContactInquiryInput>({
    resolver: zodResolver(contactInquirySchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", phone: "+61 ", message: "", website: "" },
  });
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    const res = await submitContactInquiryAction(values);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setSent(true);
  });

  if (sent) {
    return (
      <div className="rounded-xl border border-border bg-secondary/40 p-6 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-primary" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-foreground">Message received</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Thank you for contacting Himalaya Wheels. Our team will reply to {getValues("email")} shortly.
        </p>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          tabIndex={-1}
          autoComplete="off"
          {...register("website")}
        />
      </div>

      <FormInput
        id="contact-name"
        label="Full name"
        required
        autoComplete="name"
        error={errors.name?.message}
        {...register("name")}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          id="contact-email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <FormInput
          id="contact-phone"
          label="Phone / WhatsApp"
          type="tel"
          error={errors.phone?.message}
          {...register("phone")}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="contact-message">How can we help?</Label>
        <textarea
          id="contact-message"
          rows={4}
          required
          aria-invalid={Boolean(errors.message)}
          aria-describedby={errors.message ? "contact-message-error" : undefined}
          className="w-full rounded-lg border border-input bg-card p-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
          placeholder="Tell us your route, dates, or question..."
          {...register("message")}
        />
        <FieldError id="contact-message-error" message={errors.message?.message} />
      </div>

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? "Sending..." : "Send Message"}
      </Button>
    </form>
  );
}
