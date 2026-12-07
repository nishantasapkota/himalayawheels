import Link from "next/link";
import { Suspense } from "react";
import { updateUserRoleAction } from "@/app/admin/actions";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_FILTER_BAR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { UserDetailButton } from "@/components/admin/detail-inspectors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { USER_ROLES, type UserRole } from "@/lib/constants";
import { formatNepalDate } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminUsersPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: { q?: string; role?: UserRole; page?: number }) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.role) sp.set("role", params.role);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/customers?${qs}` : "/admin/customers";
}

async function CustomersAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [session, raw] = await Promise.all([requirePageRole("admin"), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawRole = str(raw.role);
  const role = USER_ROLES.includes(rawRole as UserRole) ? (rawRole as UserRole) : undefined;
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAdminUsersPaginated({ q, role, page, pageSize: 25 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Administration · Admin Only"
        title="Users & Roles"
        description="Manage customer, staff, and admin permissions. Every role change is logged in the audit trail."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{result.totalCount}</strong> users
          </div>
        }
      />

      <form method="GET" action="/admin/customers" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search name or email..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="role"
          aria-label="Filter by role"
          defaultValue={role ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All roles</option>
          {USER_ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || role ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/customers">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">User</th>
                <th className="px-5 py-3.5 font-semibold">Verified</th>
                <th className="px-5 py-3.5 font-semibold">Joined</th>
                <th className="px-5 py-3.5 font-semibold">Role</th>
                <th className="px-5 py-3.5 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((u) => (
                <tr key={u.id} className={ADMIN_TABLE_ROW_CLASS}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-foreground">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant={u.emailVerified ? "default" : "secondary"}>
                      {u.emailVerified ? "Verified" : "Unverified"}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-muted-foreground tabular-nums">
                    {formatNepalDate(u.createdAt)}
                  </td>
                  <td className="px-5 py-3.5">
                    <form
                      action={async (formData: FormData) => {
                        "use server";
                        await updateUserRoleAction({
                          userId: u.id,
                          role: formData.get("role"),
                        });
                      }}
                      className="flex items-center gap-2"
                    >
                      <select
                        name="role"
                        defaultValue={u.role}
                        disabled={u.id === session.user.id}
                        className={`${ADMIN_SELECT_CLASS} h-8 px-2.5 text-xs capitalize disabled:opacity-60`}
                      >
                        {USER_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      {u.id !== session.user.id ? (
                        <Button
                          type="submit"
                          size="sm"
                          variant="outline"
                          className={`h-8 bg-white text-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
                        >
                          Save
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">(you)</span>
                      )}
                    </form>
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <UserDetailButton
                      user={{
                        id: u.id,
                        name: u.name,
                        email: u.email,
                        emailVerified: u.emailVerified,
                        role: u.role,
                        createdAt: u.createdAt.toISOString(),
                      }}
                    />
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">
                    No users match the current filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          totalCount={result.totalCount}
          page={result.page}
          pageSize={result.pageSize}
          totalPages={result.totalPages}
          prevHref={result.page > 1 ? buildHref({ q, role, page: result.page - 1 }) : null}
          nextHref={
            result.page < result.totalPages ? buildHref({ q, role, page: result.page + 1 }) : null
          }
          itemLabel="users"
        />
      </div>
    </div>
  );
}

export default function AdminCustomersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CustomersAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
