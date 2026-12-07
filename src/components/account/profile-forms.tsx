"use client";

import { CheckCircle2, KeyRound, LogOut, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateCustomerProfileAction } from "@/app/account/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

type ProfileFormsProps = {
  initialName: string;
  email: string;
  emailVerified: boolean;
  role: string;
  memberSince: string;
  sessionExpiresFormatted: string;
};

export function ProfileForms({
  initialName,
  email,
  emailVerified,
  role,
  memberSince,
  sessionExpiresFormatted,
}: ProfileFormsProps) {
  const router = useRouter();

  // Personal details state
  const [name, setName] = useState(initialName);
  const [isSavingProfile, startProfileTransition] = useTransition();
  const [profileStatus, setProfileStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Sign out state
  const [signingOut, setSigningOut] = useState(false);

  function handleProfileSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileStatus(null);
    startProfileTransition(async () => {
      const res = await updateCustomerProfileAction({ name });
      if (!res.ok) {
        setProfileStatus({ kind: "error", text: res.error });
        return;
      }
      setName(res.name);
      setProfileStatus({ kind: "success", text: "Your display name has been updated." });
      router.refresh();
    });
  }

  async function handlePasswordSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordStatus(null);

    if (newPassword.length < 12) {
      setPasswordStatus({
        kind: "error",
        text: "New password must be at least 12 characters long.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordStatus({
        kind: "error",
        text: "New password and confirmation do not match.",
      });
      return;
    }

    setSavingPassword(true);
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions,
      });

      if (result.error) {
        setPasswordStatus({
          kind: "error",
          text: result.error.message || "Could not update password. Check your current password.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordStatus({
        kind: "success",
        text: "Password updated successfully.",
      });
    } catch {
      setPasswordStatus({
        kind: "error",
        text: "Something went wrong while updating your password.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await authClient.signOut();
      router.push("/sign-in");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start gap-3 border-b border-border pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-[#1f2b4d]">
            <UserRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#1f2b4d]">Personal details</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Used on your booking confirmations, driver dispatch sheets, and receipts.
            </p>
          </div>
        </div>

        <form onSubmit={handleProfileSubmit} className="mt-5 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="account-name">Full name</Label>
              <Input
                id="account-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                className="min-h-[44px] rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="account-email">Email address</Label>
              <div className="relative">
                <Input
                  id="account-email"
                  value={email}
                  readOnly
                  disabled
                  className="min-h-[44px] rounded-xl bg-secondary/50 pr-24 text-muted-foreground"
                />
                {emailVerified ? (
                  <span className="pointer-events-none absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Verified
                  </span>
                ) : null}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Guest bookings made with this email link to your dashboard automatically.
              </p>
            </div>
          </div>

          <div className="grid gap-4 rounded-xl border border-border/80 bg-background/60 p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground">Account type</p>
              <p className="mt-0.5 font-medium capitalize text-[#1f2b4d]">{role}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Member since</p>
              <p className="mt-0.5 font-medium text-[#1f2b4d] tabular-nums">{memberSince}</p>
            </div>
          </div>

          {profileStatus ? (
            <p
              role="status"
              className={
                profileStatus.kind === "success"
                  ? "rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                  : "rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              }
            >
              {profileStatus.text}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isSavingProfile || name.trim() === initialName.trim()}
              className="min-h-[44px] rounded-xl bg-[#3d8fce] px-5 hover:bg-[#337db8]"
            >
              {isSavingProfile ? "Saving..." : "Save changes"}
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start gap-3 border-b border-border pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-[#1f2b4d]">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#1f2b4d]">Change password</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Use a unique password of at least 12 characters.
            </p>
          </div>
        </div>

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="current-password">Current password</Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="min-h-[44px] rounded-xl"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                className="min-h-[44px] rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                className="min-h-[44px] rounded-xl"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={revokeOtherSessions}
              onChange={(e) => setRevokeOtherSessions(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-[#3d8fce]"
            />
            Sign out of other active devices after updating password
          </label>

          {passwordStatus ? (
            <p
              role="status"
              className={
                passwordStatus.kind === "success"
                  ? "rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                  : "rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
              }
            >
              {passwordStatus.text}
            </p>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={savingPassword || !currentPassword || !newPassword || !confirmPassword}
              variant="outline"
              className="min-h-[44px] rounded-xl px-5"
            >
              {savingPassword ? "Updating..." : "Update password"}
            </Button>
          </div>
        </form>
      </section>

      <section className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-card p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-sm font-semibold text-[#1f2b4d]">Current session</h2>
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            Signed in as {email} · Session valid until {sessionExpiresFormatted}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={signingOut}
          onClick={handleSignOut}
          className="min-h-[44px] shrink-0 rounded-xl"
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
          {signingOut ? "Signing out..." : "Sign out"}
        </Button>
      </section>
    </div>
  );
}
