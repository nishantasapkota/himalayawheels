import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/server/auth/session";
import { listAdminNotifications } from "@/server/services/notification.service";

export async function GET() {
  try {
    await requireRole(["staff", "admin"]);
    const data = await listAdminNotifications(30);
    return NextResponse.json({
      unreadCount: data.unreadCount,
      items: data.items.map((item) => ({
        id: item.id,
        type: item.type,
        title: item.title,
        body: item.body,
        href: item.href,
        isRead: item.isRead,
        createdAt: item.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load notifications." }, { status: 500 });
  }
}
