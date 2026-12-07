import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";
import type { UserRole } from "@/lib/constants";

/**
 * Role-based access control shared between the Better Auth server plugin
 * and the browser auth client.
 *
 * Role split:
 * - customer: public bookings + own account only
 * - staff: day-to-day operations (bookings, calendar, fleet/tours availability, inquiries, CMS)
 * - admin: everything staff can do, plus refunds, pricing/seasonal rules, settings, users/roles, audit logs
 */
export const statement = {
  ...defaultStatements,
  booking: ["read", "update", "cancel", "assign_vehicle", "refund"],
  catalog: ["read", "create", "update", "delete"],
  pricing: ["read", "manage"],
  inquiry: ["read", "update", "quote"],
  cms: ["read", "manage"],
  settings: ["read", "manage"],
  audit: ["read"],
} as const;

export const ac = createAccessControl(statement);

export const customerRole = ac.newRole({
  user: [],
  session: [],
  booking: [],
  catalog: ["read"],
  pricing: [],
  inquiry: [],
  cms: ["read"],
  settings: [],
  audit: [],
});

export const staffRole = ac.newRole({
  user: [],
  session: [],
  booking: ["read", "update", "cancel", "assign_vehicle"],
  catalog: ["read", "create", "update"],
  pricing: ["read"],
  inquiry: ["read", "update", "quote"],
  cms: ["read", "manage"],
  settings: ["read"],
  audit: [],
});

export const adminRole = ac.newRole({
  ...adminAc.statements,
  booking: ["read", "update", "cancel", "assign_vehicle", "refund"],
  catalog: ["read", "create", "update", "delete"],
  pricing: ["read", "manage"],
  inquiry: ["read", "update", "quote"],
  cms: ["read", "manage"],
  settings: ["read", "manage"],
  audit: ["read"],
});

export const roles = {
  customer: customerRole,
  staff: staffRole,
  admin: adminRole,
} satisfies Record<UserRole, ReturnType<typeof ac.newRole>>;
