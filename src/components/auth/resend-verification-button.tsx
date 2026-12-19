"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type ResendVerificationButtonProps = {
  email: string;
  callbackURL?: string;
  variant?: "default" | "outline" | "secondary" | "ghost";
  className?: string;
};

/**
 * Triggers a fresh email-verification link via Better Auth and reports
 * delivery or rate-limit feedback inline.
 */
export function ResendVerificationButton({
  email,
  callbackURL = "/account",
  variant = "outline",
  className,
}: ResendVerificationButtonProps) {
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function handleResend() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setStatus({ kind: "error", text: "Enter your email address above first." });
      return;
    }

    setSending(true);
    setStatus(null);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: normalizedEmail,
        callbackURL,
      });

      if (error) {
        if (error.status === 429) {
          setStatus({
            kind: "error",
            text: "Too many requests. Please wait a few minutes and try again.",
          });
        } else if (error.code === "EMAIL_DELIVERY_FAILED" || error.status >= 500) {
          setStatus({
            kind: "error",
            text: "Email delivery failed. Please try again later or contact support.",
          });
        } else {
          setStatus({
            kind: "error",
            text: error.message || "Could not resend verification email.",
          });
        }
        return;
      }

      setStatus({
        kind: "success",
        text: "If an unverified account matches that email, a new verification link has been sent.",
      });
    } catch {
      setStatus({
        kind: "error",
        text: "Unable to send verification email right now. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant={variant}
        onClick={handleResend}
        disabled={sending}
        className={className}
      >
        {sending ? "Sending..." : "Resend verification email"}
      </Button>
      {status ? (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={
            status.kind === "success"
              ? "rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
              : "rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
          }
        >
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
