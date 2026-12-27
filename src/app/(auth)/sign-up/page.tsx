"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { ResendVerificationButton } from "@/components/auth/resend-verification-button";
import { FormInput } from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { signUpFormSchema } from "@/lib/form-schemas";
import { safeNextPath } from "@/lib/safe-redirect";

function SignUpForm() {
  const searchParams = useSearchParams();
  const requestedNext = safeNextPath(searchParams.get("next"));
  const signInHref = requestedNext
    ? `/sign-in?next=${encodeURIComponent(requestedNext)}`
    : "/sign-in";
  const callbackURL = requestedNext ?? "/account";

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof signUpFormSchema>>({
    resolver: zodResolver(signUpFormSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", password: "" },
  });
  const email = useWatch({ control, name: "email" });
  const [error, setError] = useState<string | null>(null);
  const [deliveryFailed, setDeliveryFailed] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    setDeliveryFailed(false);

    try {
      const { error: authError } = await authClient.signUp.email({
        name: values.name,
        email: values.email.toLowerCase(),
        password: values.password,
        callbackURL,
      });

      if (authError) {
        if (authError.code === "EMAIL_DELIVERY_FAILED") {
          setDeliveryFailed(true);
          setError(
            "Your account was created, but we could not deliver the verification email right now.",
          );
        } else if (authError.status === 429) {
          setError("Too many sign-up attempts. Please wait a few minutes and try again.");
        } else {
          setError("Could not create account. Please verify your details and try again.");
        }
        return;
      }

      setSubmitted(true);
    } catch {
      setError("Unable to create account right now. Please try again.");
    }
  });

  if (submitted) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Check your email</CardTitle>
          <CardDescription>
            {requestedNext?.startsWith("/book")
              ? "We have sent a verification link to your email. Click it to verify your account and return straight to your saved booking."
              : "If your email address can be registered, we have sent a verification link. Please verify your email before signing in."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Sent to <strong>{email.trim().toLowerCase()}</strong>. Did not receive it? Check your
            spam folder or request another email below.
          </p>
          <ResendVerificationButton
            email={email}
            callbackURL={callbackURL}
            className="w-full"
          />
          <Button asChild className="w-full" variant="outline">
            <Link href={signInHref}>Back to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create account</CardTitle>
        <CardDescription>
          {requestedNext?.startsWith("/book")
            ? "Create an account to complete your booking — your trip details are saved."
            : requestedNext?.startsWith("/account/inquiries/")
              ? "Create an account with your enquiry email to view your quotation and proceed to checkout."
            : "Create your Himalaya Wheels account to book vehicles and manage your trips."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" onSubmit={onSubmit} noValidate className="space-y-4">
          <FormInput
            id="signup-name"
            label="Full name"
            required
            autoComplete="name"
            error={errors.name?.message}
            {...register("name")}
          />

          <FormInput
            id="signup-email"
            label="Email"
            type="email"
            required
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />

          <FormInput
            id="signup-password"
            label="Password (min. 12 characters)"
            type="password"
            required
            autoComplete="new-password"
            error={errors.password?.message}
            {...register("password")}
          />

          {error ? (
            <div role="alert" className="space-y-2 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <p>{error}</p>
              {deliveryFailed ? (
                <ResendVerificationButton
                  email={email}
                  callbackURL={callbackURL}
                  variant="outline"
                  className="w-full bg-card text-foreground"
                />
              ) : null}
            </div>
          ) : null}

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link href={signInHref} className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-secondary/50" />}>
      <SignUpForm />
    </Suspense>
  );
}
