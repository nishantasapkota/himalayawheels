"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatNepalDate, formatNepalDateTime } from "@/lib/formatters";

export function UserDetailButton({
  user,
}: {
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    role: string;
    createdAt: string;
  };
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        View
      </Button>

      <AdminDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={user.name}
        subtitle={user.email}
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {user.role}
            </Badge>
            <Badge variant={user.emailVerified ? "default" : "secondary"}>
              {user.emailVerified ? "Email Verified" : "Unverified"}
            </Badge>
          </div>
          <dl className="grid gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">User ID</dt>
              <dd className="mt-0.5 break-all font-mono text-foreground">{user.id}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="mt-0.5 break-all font-medium text-foreground">{user.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Joined (Nepal Time)</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {formatNepalDate(new Date(user.createdAt))}
              </dd>
            </div>
          </dl>
        </div>
      </AdminDrawer>
    </>
  );
}

export function AuditLogDetailButton({
  entry,
}: {
  entry: {
    id: string;
    action: string;
    entity: string;
    entityId: string | null;
    metadata: Record<string, unknown>;
    createdAt: string;
    actorName: string | null;
    actorEmail: string | null;
  };
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        View
      </Button>

      <AdminDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={entry.action}
        subtitle={formatNepalDateTime(new Date(entry.createdAt))}
      >
        <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Actor</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {entry.actorName ?? "System"}
              </dd>
              {entry.actorEmail ? (
                <dd className="break-all text-muted-foreground">{entry.actorEmail}</dd>
              ) : null}
            </div>
            <div>
              <dt className="text-muted-foreground">Entity</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">{entry.entity}</dd>
              {entry.entityId ? (
                <dd className="break-all font-mono text-muted-foreground">{entry.entityId}</dd>
              ) : null}
            </div>
          </dl>
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Full Metadata JSON
            </h3>
            <pre className="overflow-x-auto rounded-xl border border-border bg-secondary/30 p-4 font-mono text-xs leading-relaxed text-foreground">
              {JSON.stringify(entry.metadata, null, 2)}
            </pre>
          </div>
        </div>
      </AdminDrawer>
    </>
  );
}
