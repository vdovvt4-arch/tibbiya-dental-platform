"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/lib/types";
import { markAllNotificationsRead, markNotificationRead } from "@/app/notifications/actions";
import { PushToggle } from "@/components/push-toggle";

export function NotificationsBell({
  notifications,
  userId,
}: {
  notifications: NotificationItem[];
  userId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(notifications);
  const [, startTransition] = useTransition();
  const router = useRouter();

  useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  useEffect(() => {
    if (!userId || userId.startsWith("demo-")) return;
    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel(`realtime-notifs-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const next = payload.new as NotificationItem;
          if (!next?.id) return;
          setItems((prev) => {
            if (prev.some((x) => x.id === next.id)) return prev;
            return [next, ...prev].slice(0, 30);
          });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const unreadCount = items.filter((n) => !n.read_at).length;

  function handleOpenNotification(n: NotificationItem) {
    if (!n.read_at) {
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)),
      );
      startTransition(() => {
        markNotificationRead(n.id);
      });
    }
    setOpen(false);
    if (n.link) router.push(n.link);
  }

  function handleMarkAll() {
    const now = new Date().toISOString();
    setItems((prev) => prev.map((x) => ({ ...x, read_at: x.read_at ?? now })));
    startTransition(() => {
      markAllNotificationsRead();
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-10 cursor-pointer place-items-center rounded-xl text-slate-600 transition hover:bg-brand-50 hover:text-brand-700"
        aria-label="الإشعارات"
        title="الإشعارات"
      >
        <Bell className="size-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? "+9" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="fixed inset-x-4 top-18 z-40 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:left-0 sm:mt-2 sm:w-96">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="font-bold text-slate-900">الإشعارات</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                >
                  <CheckCheck className="size-3.5" />
                  تحديد الكل كمقروء
                </button>
              )}
            </div>
            <PushToggle variant="compact" isDemo={!userId || userId.startsWith("demo-")} />
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">لا توجد إشعارات حالياً</p>
              ) : (
                items.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleOpenNotification(n)}
                    className={cn(
                      "block w-full cursor-pointer px-4 py-3 text-right transition hover:bg-slate-50",
                      !n.read_at && "bg-brand-50/50",
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn("text-sm", n.read_at ? "font-medium text-slate-700" : "font-bold text-slate-900")}>
                        {n.title}
                      </p>
                      {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600" />}
                    </div>
                    {n.body && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{n.body}</p>}
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      {new Date(n.created_at).toLocaleDateString("ar-IQ", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
