import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/account/change-password-form";
import { AdminPageHeader, AdminPageSkeleton } from "@/components/admin/admin-ui";
import { requirePageRole } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Profile & Security",
  robots: { index: false, follow: false },
};

async function ProfileAdminContent() {
  const session = await requirePageRole(["staff", "admin"]);

  return (
    <div className="max-w-3xl space-y-6">
      <AdminPageHeader
        eyebrow="Account"
        title="Profile & Security"
        description={`Signed in as ${session.user.email} (${session.user.role})`}
      />

      <ChangePasswordForm />
    </div>
  );
}

export default function AdminProfilePage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ProfileAdminContent />
    </Suspense>
  );
}
