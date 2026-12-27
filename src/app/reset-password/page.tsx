"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormInput } from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { resetPasswordFormSchema } from "@/lib/form-schemas";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const urlError = searchParams.get("error");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetPasswordFormSchema>>({
    resolver: zodResolver(resetPasswordFormSchema),
    mode: "onTouched",
    defaultValues: { newPassword: "", confirmPassword: "" },
  });
  const [error, setError] = useState<string | null>(null);
  const [tokenInvalid, setTokenInvalid] = useState(Boolean(urlError) || !token);
  const [completed, setCompleted] = useState(false);

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    setError(null);

    try {
      const { error: authError } = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (authError) {
        if (authError.code === "INVALID_TOKEN") {
          setTokenInvalid(true);
          return;
        }
        if (authError.status === 429) {
          setError("Too many attempts. Please wait a few minutes and try again.");
          return;
        }
        setError(authError.message || "Could not reset password. Please request a new link.");
        return;
      }

      setCompleted(true);
      router.replace("/sign-in?reset=1");
    } catch {
      setError("Unable to reset password right now. Please try again.");
    }
  });

  if (tokenInvalid) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Reset link invalid or expired</CardTitle>
          <CardDescription>
            This password reset link is invalid or has expired. Please request a new reset link to
            continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button asChild className="w-full">
            <Link href="/forgot-password">Request new reset link</Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link href="/sign-in">Back to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (completed) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Password updated</CardTitle>
          <CardDescription>
            Your password has been reset. Redirecting you to sign in...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild className="w-full">
            <Link href="/sign-in?reset=1">Continue to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set new password</CardTitle>
        <CardDescription>
          Choose a new password of at least 12 characters for your Himalaya Wheels account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
          <FormInput
            id="reset-new-password"
            label="New password (min. 12 characters)"
            type="password"
            required
            autoComplete="new-password"
            error={errors.newPassword?.message}
            {...register("newPassword", { deps: ["confirmPassword"] })}
          />

          <FormInput
            id="reset-confirm-password"
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          {error ? (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Updating password..." : "Reset password"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Remembered your password?{" "}
          <Link href="/sign-in" className="font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-secondary/50" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
