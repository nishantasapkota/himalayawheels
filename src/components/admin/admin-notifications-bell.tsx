"use client";

import {
  Bell,
  BellRing,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Inbox,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/admin/actions";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Button } from "@/components/ui/button";
import { formatNepalDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { AdminNotificationType } from "@/server/db/schema/notification";

type NotificationItem = {
  id: string;
  type: AdminNotificationType;
  title: string;
  body: string;
  href: string;
  isRead: boolean;
  createdAt: string;
};

const SOUND_STORAGE_KEY = "hw-admin-notif-sound";

function playChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [880, 1174.66]; // A5 → D6 subtle pleasant two-tone chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      gain.gain.setValueAtTime(0.0001, now + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.3);
    });
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

async function showDesktopPushNotification(item: NotificationItem) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && "showNotification" in reg) {
        await reg.showNotification(item.title, {
          body: item.body,
          icon: "/favicon.ico",
          tag: item.id,
          data: { href: item.href },
        });
        return;
      }
    }
    const n = new Notification(item.title, {
      body: item.body,
      icon: "/favicon.ico",
      tag: item.id,
    });
    n.onclick = () => {
      window.focus();
      window.location.assign(item.href);
    };
  } catch {
    // Ignore OS notification errors
  }
}

function NotificationIcon({ type }: { type: AdminNotificationType }) {
  switch (type) {
    case "booking_confirmed":
      return <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />;
    case "booking_cancelled":
      return <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />;
    case "booking_created":
      return <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />;
    case "payment_needs_review":
      return <XCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />;
    default:
      return <Inbox className="h-4 w-4 text-sky-600" aria-hidden="true" />;
  }
}

type PushPermissionState = NotificationPermission | "unsupported";

// Browser-only settings (sound preference, push permission) are read with
// useSyncExternalStore: the server render and hydration use the defaults, and the real
// values arrive right after without setting state inside an effect.
const browserPrefListeners = new Set<() => void>();
let soundPrefFallback: boolean | null = null; // used when localStorage is unavailable

function subscribeBrowserPrefs(listener: () => void) {
  browserPrefListeners.add(listener);
  return () => {
    browserPrefListeners.delete(listener);
  };
}

function notifyBrowserPrefs() {
  for (const listener of browserPrefListeners) listener();
}

function readSoundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== "off";
  } catch {
    return soundPrefFallback ?? true;
  }
}

function writeSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    soundPrefFallback = enabled;
  }
  notifyBrowserPrefs();
}

function readPushPermission(): PushPermissionState {
  return typeof window !== "undefined" && "Notification" in window
    ? Notification.permission
    : "unsupported";
}

async function loadNotifications(): Promise<{
  unreadCount: number;
  items: NotificationItem[];
} | null> {
  try {
    const res = await fetch("/api/admin/notifications", { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as { unreadCount: number; items: NotificationItem[] };
  } catch {
    return null; // Ignore transient network errors
  }
}

export function AdminNotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [toastItem, setToastItem] = useState<NotificationItem | null>(null);
  const soundEnabled = useSyncExternalStore(subscribeBrowserPrefs, readSoundEnabled, () => true);
  const pushPermission = useSyncExternalStore(
    subscribeBrowserPrefs,
    readPushPermission,
    (): PushPermissionState => "default",
  );
  const [isPending, startTransition] = useTransition();

  const soundEnabledRef = useRef(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Register the Service Worker used for desktop push alerts
  useEffect(() => {
    if (!("Notification" in window)) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal if SW registration fails
      });
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    const data = await loadNotifications();
    if (!data) return;
    setUnreadCount(data.unreadCount);
    setItems(data.items);
  }, []);

  // Initial load + 0-second live SSE subscription
  useEffect(() => {
    let cancelled = false;
    void loadNotifications().then((data) => {
      if (cancelled || !data) return;
      setUnreadCount(data.unreadCount);
      setItems(data.items);
    });

    const eventSource = new EventSource("/api/admin/notifications/stream");

    eventSource.addEventListener("connected", () => {
      setIsLive(true);
    });

    eventSource.addEventListener("notification", (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem;
        if (!incoming || !incoming.id) return;

        setItems((prev) => {
          if (prev.some((n) => n.id === incoming.id)) return prev;
          return [incoming, ...prev].slice(0, 30);
        });
        setUnreadCount((prev) => prev + 1);

        // Live toast banner (auto-dismiss after 8s)
        setToastItem(incoming);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToastItem(null), 8000);

        // Optional chime
        if (soundEnabledRef.current) {
          playChime();
        }

        // Native OS/Browser Push Notification
        void showDesktopPushNotification(incoming);
      } catch {
        // Ignore malformed SSE event
      }
    });

    eventSource.onerror = () => {
      setIsLive(false);
    };

    return () => {
      cancelled = true;
      eventSource.close();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function handleOpen() {
    setOpen(true);
    setLoading(true);
    void fetchNotifications().finally(() => setLoading(false));
  }

  function handleToggleSound() {
    const next = !soundEnabled;
    writeSoundEnabled(next);
    if (next) playChime();
  }

  async function handleEnablePush() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await Notification.requestPermission();
      notifyBrowserPrefs();
      if (perm === "granted") {
        if ("serviceWorker" in navigator) {
          await navigator.serviceWorker.register("/sw.js").catch(() => {});
        }
        await showDesktopPushNotification({
          id: `test-${Date.now()}`,
          type: "booking_confirmed",
          title: "Desktop Push Alerts Enabled",
          body: "You will now receive instant alerts for new bookings and enquiries.",
          href: "/admin",
          isRead: true,
          createdAt: new Date().toISOString(),
        });
      }
    } catch {
      // Ignore permission errors
    }
  }

  function handleSelectNotification(item: NotificationItem) {
    if (!item.isRead) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      setUnreadCount((prev) => Math.max(0, prev - 1));
      startTransition(async () => {
        await markNotificationReadAction(item.id);
      });
    }
    setToastItem(null);
    setOpen(false);
    router.push(item.href);
  }

  function handleMarkAllRead() {
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label={
          unreadCount > 0
            ? `Open notifications (${unreadCount} unread)`
            : "Open notifications"
        }
        className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-secondary/40 text-foreground transition-colors hover:bg-secondary active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {isLive ? (
          <span
            title="Live notifications connected"
            className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-card"
          />
        ) : null}
        {unreadCount > 0 ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </button>

      {/* Live Toast Popup Banner */}
      {toastItem && typeof document !== "undefined"
        ? createPortal(
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-5 right-5 z-50 w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-card shadow-2xl ring-1 ring-black/5"
            >
              <div className="flex items-start gap-3 p-4">
                <span className="mt-0.5 shrink-0">
                  <NotificationIcon type={toastItem.type} />
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectNotification(toastItem)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <p className="text-xs font-semibold text-foreground">{toastItem.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                    {toastItem.body}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-primary">Click to open →</p>
                </button>
                <button
                  type="button"
                  onClick={() => setToastItem(null)}
                  aria-label="Dismiss notification"
                  className="shrink-0 cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}

      <AdminDrawer
        open={open}
        onClose={() => setOpen(false)}
        title="Notifications"
        subtitle={
          isLive
            ? unreadCount > 0
              ? `Live · ${unreadCount} unread`
              : "Live · All caught up"
            : "Connecting to live stream..."
        }
      >
        <div className="space-y-4">
          {/* Controls bar: Push Alerts + Sound + Mark all read */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/25 p-3">
            <div className="flex flex-wrap items-center gap-2">
              {pushPermission !== "unsupported" ? (
                pushPermission === "granted" ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 ring-1 ring-emerald-200">
                    <BellRing className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    Push active
                  </span>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="default"
                    onClick={() => void handleEnablePush()}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    {pushPermission === "denied" ? "Push blocked in browser" : "Enable push alerts"}
                  </Button>
                )
              ) : null}

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleToggleSound}
                className="h-8 gap-1.5 text-xs"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Sound on
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                    Muted
                  </>
                )}
              </Button>
            </div>

            {unreadCount > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={handleMarkAllRead}
                className="h-8 gap-1 text-xs"
              >
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Mark all read
              </Button>
            ) : null}
          </div>

          {loading && items.length === 0 ? (
            <div className="space-y-2.5">
              <div className="h-16 animate-pulse rounded-xl bg-secondary/60" />
              <div className="h-16 animate-pulse rounded-xl bg-secondary/60" />
              <div className="h-16 animate-pulse rounded-xl bg-secondary/60" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-border bg-secondary/25 px-4 py-12 text-center">
              <p className="text-sm font-medium text-foreground">No notifications yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                New bookings, payments, cancellations, and enquiries will push here in real time.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectNotification(item)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/50",
                      !item.isRead ? "bg-primary/[0.05]" : "bg-card",
                    )}
                  >
                    <span className="mt-0.5 shrink-0">
                      <NotificationIcon type={item.type} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={cn(
                            "truncate text-xs text-foreground",
                            !item.isRead ? "font-semibold" : "font-medium",
                          )}
                        >
                          {item.title}
                        </p>
                        {!item.isRead ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {item.body}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground/80 tabular-nums">
                        {formatNepalDateTime(new Date(item.createdAt))}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </AdminDrawer>
    </>
  );
}
