import type { Metadata } from "next";
import { ProfileForms } from "@/components/account/profile-forms";
import { formatNepalDateTime } from "@/lib/formatters";
import { requirePageUser } from "@/server/auth/session";
import { getCustomerProfile } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Profile & Security",
  robots: { index: false, follow: false },
};

export default async function AccountProfilePage() {
  const session = await requirePageUser("/sign-in?next=/account/profile");
  const profile = await getCustomerProfile(session.user.id);

  const memberSince = profile?.createdAt
    ? new Intl.DateTimeFormat("en-AU", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Asia/Kathmandu",
      }).format(profile.createdAt)
    : "2026";

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-card p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
          Account Settings
        </p>
        <h1 className="mt-1 font-display text-3xl font-normal tracking-tight text-[#1f2b4d]">
          Profile &amp; Security
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Update your traveler name, manage your password, and review your active session.
        </p>
      </div>

      <ProfileForms
        initialName={profile?.name ?? session.user.name}
        email={profile?.email ?? session.user.email}
        emailVerified={profile?.emailVerified ?? session.user.emailVerified}
        role={session.user.role}
        memberSince={memberSince}
        sessionExpiresFormatted={formatNepalDateTime(session.expiresAt)}
      />
    </div>
  );
}
