"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { io as createSocket } from "socket.io-client";

import api from "@/lib/api";
import { cn } from "@/lib/utils";
import { getToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// Bell in the header: unread count, the latest 20 notifications, live updates.
export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    function load() {
      api
        .get("/notifications")
        .then(({ data }) => {
          setItems(data.items);
          setUnread(data.unreadCount);
        })
        .catch(() => {});
    }

    const baseUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001/api").replace(/\/api\/?$/, "");
    const socket = createSocket(baseUrl, { auth: { token: getToken() } });
    socket.on("connect", load); // also runs after a reconnect, so nothing is missed
    socket.on("notification:new", load);
    load();
    return () => socket.disconnect();
  }, []);

  function openItem(n) {
    if (!n.readAt) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnread((c) => Math.max(0, c - 1));
      api.patch(`/notifications/${n.id}/read`).catch(() => {});
    }
    if (n.projectId) router.push(`/projects/${n.projectId}${n.taskId ? `?task=${n.taskId}` : ""}`);
  }

  function markAllRead() {
    setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt || new Date().toISOString() })));
    setUnread(0);
    api.patch("/notifications/read-all").catch(() => {});
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="relative" />}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      >
        <Bell className="h-4.5 w-4.5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="max-h-96 w-80">
        <p className="px-2 py-1.5 text-sm font-semibold">Notifications</p>
        {items.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">Nothing yet.</p>
        ) : (
          items.map((n) => (
            <DropdownMenuItem key={n.id} onClick={() => openItem(n)} className="items-start gap-2 py-2">
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-emerald-400")} />
              <span className="min-w-0">
                <span className={cn("block break-words text-xs", n.readAt ? "text-muted-foreground" : "font-medium")}>{n.message}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">
                  {new Date(n.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </span>
            </DropdownMenuItem>
          ))
        )}
        {unread > 0 && (
          <DropdownMenuItem closeOnClick={false} onClick={markAllRead} className="justify-center text-xs text-emerald-400">
            Mark all as read
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
