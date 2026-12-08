"use client";

import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export function RealtimeStatusPill({ userId, role }: { userId: string; role: string }) {
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [edgeNode, setEdgeNode] = useState<string>("edge");

  useEffect(() => {
    let active = true;

    fetch("/api/edge-pulse")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { node?: string } | null) => {
        if (active && data?.node) {
          setEdgeNode(data.node);
        }
      })
      .catch(() => null);

    if (userId.startsWith("demo-")) {
      setConnected(true);
      return () => {
        active = false;
      };
    }

    const supabase = createBrowserSupabase();
    const channel = supabase.channel("tibbiya-live-cluster", {
      config: { presence: { key: userId } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        if (!active) return;
        const state = channel.presenceState();
        setOnlineCount(Math.max(1, Object.keys(state).length));
      })
      .subscribe(async (status) => {
        if (!active) return;
        if (status === "SUBSCRIBED") {
          setConnected(true);
          await channel.track({ role, at: Date.now() });
        } else if (status === "CLOSED" || status === "CHANNEL_ERROR") {
          setConnected(false);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId, role]);

  return (
    <div
      title={`خادم الوقت الحقيقي (WebSocket) متصل عبر عقدة ${edgeNode}`}
      className={cn(
        "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold sm:inline-flex",
        connected
          ? "border-emerald-200 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300"
          : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400",
      )}
    >
      <Radio className={cn("size-3.5", connected && "animate-pulse text-emerald-600")} />
      <span>{connected ? "مباشر" : "اتصال..."}</span>
      <span className="opacity-50">·</span>
      <span>{onlineCount} متصل</span>
      <span className="hidden opacity-50 md:inline">·</span>
      <span className="hidden font-mono uppercase md:inline">{edgeNode}</span>
    </div>
  );
}
