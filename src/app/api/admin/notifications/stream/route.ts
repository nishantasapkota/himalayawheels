import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { UserRole } from "@/lib/constants";
import { AuthError, getSessionFromHeaders, requireRole } from "@/server/auth/session";
import { subscribeAdminNotifications } from "@/server/services/notification.service";

const STREAM_ROLES: readonly UserRole[] = ["staff", "admin"];
/** How often the open stream re-checks that the session is still valid, unbanned and staff. */
const REVALIDATE_INTERVAL_MS = 60_000;
/** Hard cap on a single connection; EventSource reconnects and re-authenticates from scratch. */
const MAX_STREAM_LIFETIME_MS = 15 * 60_000;

async function isStillAuthorized(requestHeaders: Headers, sessionId: string): Promise<boolean> {
  try {
    const current = await getSessionFromHeaders(requestHeaders);
    return Boolean(
      current &&
        current.sessionId === sessionId &&
        !current.user.banned &&
        STREAM_ROLES.includes(current.user.role) &&
        current.expiresAt.getTime() > Date.now(),
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  let sessionId: string;
  try {
    const session = await requireRole(STREAM_ROLES);
    sessionId = session.sessionId;
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();

  let cleanup: (() => void) | undefined;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const sendChunk = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
          cleanup?.();
        }
      };

      // Initial connection confirmation event
      sendChunk("event: connected\ndata: {\"ok\":true}\n\n");

      const unsubscribe = subscribeAdminNotifications((notification) => {
        sendChunk(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
      });

      const heartbeat = setInterval(() => {
        sendChunk(": ping\n\n");
      }, 25_000);

      // Sessions can be revoked, users banned or demoted after connecting: re-check
      // periodically and close the stream as soon as access is lost.
      const requestHeaders = new Headers(request.headers);
      const revalidate = setInterval(() => {
        void isStillAuthorized(requestHeaders, sessionId).then((ok) => {
          if (!ok) {
            sendChunk("event: unauthorized\ndata: {}\n\n");
            cleanup?.();
          }
        });
      }, REVALIDATE_INTERVAL_MS);

      const lifetime = setTimeout(() => cleanup?.(), MAX_STREAM_LIFETIME_MS);

      cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        clearInterval(revalidate);
        clearTimeout(lifetime);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      };

      request.signal.addEventListener("abort", () => {
        cleanup?.();
      });
    },
    cancel() {
      cleanup?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
