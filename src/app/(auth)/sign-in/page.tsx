"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useEffect, useState } from "react";
import { ResendVerificationButton } from "@/components/auth/resend-verification-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { safeNextPath } from "@/lib/safe-redirect";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedNext = safeNextPath(searchParams.get("next"));
  const resetToken = searchParams.get("token");
  const passwordResetSuccess = searchParams.get("reset") === "1";
  const callbackError = searchParams.get("error");
  const callbackURL = requestedNext ?? "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(
    callbackError === "TOKEN_EXPIRED" || callbackError === "INVALID_TOKEN",
  );
  const [loading, setLoading] = useState(false);

  // Support any legacy password-reset links that targeted /sign-in?token=...
  useEffect(() => {
    if (resetToken) {
      router.replace(`/reset-password?token=${encodeURIComponent(resetToken)}`);
    }
  }, [resetToken, router]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNeedsVerification(false);
    setLoading(true);

    try {
      const { data, error: authError } = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
        ...(requestedNext ? { callbackURL: requestedNext } : {}),
      });

      if (authError) {
        if (authError.code === "EMAIL_NOT_VERIFIED" || authError.status === 403) {
          setNeedsVerification(true);
          setError(
            "Your email address is not yet verified. Check your inbox or resend the verification email below.",
          );
        } else if (authError.status === 429) {
          setError("Too many sign-in attempts. Please wait a few minutes and try again.");
        } else {
          setError("Invalid email or password.");
        }
        setLoading(false);
        return;
      }

      const role = (data?.user as { role?: string } | undefined)?.role;
      const fallback = role === "admin" || role === "staff" ? "/admin" : "/account";
      window.location.assign(requestedNext ?? fallback);
    } catch {
      setError("Unable to sign in right now. Please try again.");
      setLoading(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>
          {requestedNext?.startsWith("/book")
            ? "Sign in to complete your booking — your trip details are saved and you'll return straight to checkout."
            : requestedNext?.startsWith("/account/inquiries/")
              ? "Sign in with your enquiry email to view your quotation and proceed to checkout."
              : "Access your bookings or the Himalaya Wheels staff dashboard."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {passwordResetSuccess ? (
          <p
            role="status"
            className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            Your password has been reset. You can now sign in with your new password.
          </p>
        ) : null}

        {callbackError && !error ? (
          <p role="alert" className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {callbackError === "TOKEN_EXPIRED" || callbackError === "INVALID_TOKEN"
              ? "That verification link is invalid or has expired. Enter your email below and request a new link."
              : "Authentication could not be completed. Please try again."}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="signin-email">Email</Label>
            <Input
              id="signin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="signin-password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="signin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        {needsVerification ? (
          <div className="mt-4">
            <ResendVerificationButton
              email={email}
              callbackURL={callbackURL}
              className="w-full"
            />
          </div>
        ) : null}

        <p className="mt-5 text-center text-xs text-muted-foreground">
          New to Himalaya Wheels?{" "}
          <Link
            href={requestedNext ? `/sign-up?next=${encodeURIComponent(requestedNext)}` : "/sign-up"}
            className="font-medium text-primary hover:underline"
          >
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-secondary/50" />}>
      <SignInForm />
    </Suspense>
  );
}
