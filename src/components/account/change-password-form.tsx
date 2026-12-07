"use client";

import { KeyRound } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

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

  return (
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
  );
}
