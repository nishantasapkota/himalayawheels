import "server-only";
import { desc, eq, sql } from "drizzle-orm";
import postgres from "postgres";
import { env } from "@/config/env";
import { db, schema } from "@/server/db";
import type { AdminNotificationType } from "@/server/db/schema/notification";

export type SerializedAdminNotification = {
  id: string;
  type: AdminNotificationType;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
};

const PG_CHANNEL = "admin_notifications";

type Subscriber = (notification: SerializedAdminNotification) => void;

type GlobalBroadcaster = {
  subscribers: Set<Subscriber>;
  listenerSql?: ReturnType<typeof postgres>;
  listeningPromise?: Promise<void>;
  recentIds: Set<string>;
};

const globalForNotifications = globalThis as unknown as {
  __himalayaNotifHub?: GlobalBroadcaster;
};

function getHub(): GlobalBroadcaster {
  if (!globalForNotifications.__himalayaNotifHub) {
    globalForNotifications.__himalayaNotifHub = {
      subscribers: new Set<Subscriber>(),
      recentIds: new Set<string>(),
    };
  }
  return globalForNotifications.__himalayaNotifHub;
}

function fanOut(payload: SerializedAdminNotification) {
  const hub = getHub();
  if (hub.recentIds.has(payload.id)) return;
  hub.recentIds.add(payload.id);
  if (hub.recentIds.size > 200) {
    const first = hub.recentIds.values().next().value;
    if (first) hub.recentIds.delete(first);
  }
  for (const subscriber of hub.subscribers) {
    try {
      subscriber(payload);
    } catch {
      // Isolate individual SSE stream failures
    }
  }
}

async function ensurePgListener(): Promise<void> {
  const hub = getHub();
  if (hub.listeningPromise) return hub.listeningPromise;

  hub.listeningPromise = (async () => {
    try {
      const listenerSql = postgres(env.DATABASE_URL, {
        max: 1,
        idle_timeout: 0,
        connect_timeout: 10,
      });
      hub.listenerSql = listenerSql;

      await listenerSql.listen(PG_CHANNEL, (rawPayload) => {
        try {
          const parsed = JSON.parse(rawPayload) as SerializedAdminNotification;
          if (parsed && typeof parsed.id === "string") {
            fanOut(parsed);
          }
        } catch {
          // Ignore malformed payloads
        }
      });
    } catch (err) {
      hub.listeningPromise = undefined;
      console.error("[admin-notification] Postgres LISTEN setup failed:", err);
    }
  })();

  return hub.listeningPromise;
}

/**
 * Subscribe to real-time admin notifications (0-second delay via Postgres LISTEN/NOTIFY + local fan-out).
 * Returns an unsubscribe function to call when the SSE stream closes.
 */
export function subscribeAdminNotifications(subscriber: Subscriber): () => void {
  const hub = getHub();
  hub.subscribers.add(subscriber);
  void ensurePgListener();
  return () => {
    hub.subscribers.delete(subscriber);
  };
}

/**
 * Best-effort in-app admin notification creator + live broadcaster.
 * Never throws so notification delivery cannot disrupt booking or inquiry submission.
 */
export async function createAdminNotification(params: {
  type: AdminNotificationType;
  title: string;
  body: string;
  href: string;
}): Promise<void> {
  try {
    const [inserted] = await db
      .insert(schema.adminNotification)
      .values({
        type: params.type,
        title: params.title,
        body: params.body,
        href: params.href,
      })
      .returning();

    if (!inserted) return;

    const payload: SerializedAdminNotification = {
      id: inserted.id,
      type: inserted.type,
      title: inserted.title,
      body: inserted.body,
      href: inserted.href,
      isRead: inserted.isRead,
      createdAt: inserted.createdAt.toISOString(),
    };

    // Broadcast locally immediately AND via Postgres NOTIFY for multi-process/worker setups.
    fanOut(payload);
    await db.execute(sql`select pg_notify(${PG_CHANNEL}, ${JSON.stringify(payload)})`);
  } catch (err) {
    console.error("[admin-notification] Failed to create notification:", err);
  }
}

export async function listAdminNotifications(limit = 30) {
  const [items, countRows] = await Promise.all([
    db
      .select()
      .from(schema.adminNotification)
      .orderBy(desc(schema.adminNotification.createdAt))
      .limit(limit),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.adminNotification)
      .where(eq(schema.adminNotification.isRead, false)),
  ]);

  return {
    items,
    unreadCount: Number(countRows[0]?.count ?? 0),
  };
}

export async function markAdminNotificationRead(notificationId: string): Promise<void> {
  await db
    .update(schema.adminNotification)
    .set({ isRead: true })
    .where(eq(schema.adminNotification.id, notificationId));
}

export async function markAllAdminNotificationsRead(): Promise<void> {
  await db
    .update(schema.adminNotification)
    .set({ isRead: true })
    .where(eq(schema.adminNotification.isRead, false));
}
