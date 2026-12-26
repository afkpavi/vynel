"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Heart,
  MessageCircle,
  Quote,
  Repeat2,
  UserPlus,
} from "lucide-react";
import { useRealtime } from "@/components/providers/realtime-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  notificationsApi,
  type NotificationItem,
  type NotificationType,
} from "@/lib/realtime";
import { formatRelativeTime } from "@/lib/social";
import { cn } from "@/lib/utils";

const TYPE_META: Record<
  NotificationType,
  { icon: typeof Heart; label: string; colorClass: string }
> = {
  FOLLOW: {
    icon: UserPlus,
    label: "followed you",
    colorClass: "text-primary bg-primary/15",
  },
  LIKE: {
    icon: Heart,
    label: "liked your post",
    colorClass: "text-rose-400 bg-rose-500/15",
  },
  REPLY: {
    icon: MessageCircle,
    label: "replied to your post",
    colorClass: "text-sky-400 bg-sky-500/15",
  },
  REPOST: {
    icon: Repeat2,
    label: "reposted your post",
    colorClass: "text-emerald-400 bg-emerald-500/15",
  },
  QUOTE: {
    icon: Quote,
    label: "quoted your post",
    colorClass: "text-amber-300 bg-amber-500/15",
  },
};

export default function NotificationsPage() {
  const { data: session, isPending } = useSession();
  const { socket, setUnreadNotifications } = useRealtime();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!session) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await notificationsApi.list();
      setItems(res.notifications);
      setUnreadNotifications(res.unreadCount);
    } catch {
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [session, setUnreadNotifications]);

  useEffect(() => {
    if (isPending) return;
    loadNotifications();
  }, [isPending, loadNotifications]);

  useEffect(() => {
    if (!socket) return;

    function handleNew(payload: {
      notification: NotificationItem;
      unreadCount: number;
    }) {
      setItems((prev) => {
        if (prev.some((n) => n.id === payload.notification.id)) return prev;
        return [payload.notification, ...prev];
      });
    }

    socket.on("notification:new", handleNew);
    return () => {
      socket.off("notification:new", handleNew);
    };
  }, [socket]);

  async function handleMarkAllRead() {
    setIsMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? now })));
      setUnreadNotifications(0);
    } finally {
      setIsMarkingAll(false);
    }
  }

  async function handleMarkRead(item: NotificationItem) {
    if (item.readAt) return;
    const now = new Date().toISOString();
    setItems((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, readAt: now } : n)),
    );
    try {
      const res = await notificationsApi.markRead(item.id);
      setUnreadNotifications(res.unreadCount);
    } catch {
      // Ignore transient error
    }
  }

  const hasUnread = items.some((n) => !n.readAt);

  return (
    <div className="mx-auto min-h-screen max-w-2xl border-x border-border">
      <div className="sticky top-14 z-20 flex items-center justify-between border-b border-border bg-background/85 px-5 py-4 backdrop-blur-md lg:top-0">
        <div>
          <h1 className="font-serif text-2xl tracking-tight">Notifications</h1>
          <p className="text-xs text-muted-foreground">
            Real-time activity on your posts and profile.
          </p>
        </div>

        {session && hasUnread && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            disabled={isMarkingAll}
          >
            <CheckCheck className="size-4" />
            Mark all read
          </Button>
        )}
      </div>

      {isPending || isLoading ? (
        <div className="divide-y divide-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 p-4">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-52" />
                <Skeleton className="h-3 w-36" />
              </div>
            </div>
          ))}
        </div>
      ) : !session ? (
        <div className="p-12 text-center">
          <Bell className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">
            Sign in to see notifications
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Get live updates when people follow you or interact with your posts.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-12 text-center">
          <Bell className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">All caught up</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            New followers, likes, replies, and reposts will appear here in real
            time.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {items.map((item) => {
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            const href =
              item.type === "FOLLOW"
                ? item.actor.handle
                  ? `/u/${item.actor.handle}`
                  : "/"
                : item.post
                  ? `/post/${item.post.id}`
                  : "/";

            return (
              <Link
                key={item.id}
                href={href}
                onClick={() => handleMarkRead(item)}
                className={cn(
                  "flex items-start gap-3.5 px-5 py-4 transition-colors hover:bg-card/60",
                  !item.readAt && "bg-primary/[0.04]",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
                    meta.colorClass,
                  )}
                >
                  <Icon className="size-4" />
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm">
                      <Avatar className="size-6">
                        {item.actor.image && (
                          <AvatarImage
                            src={item.actor.image}
                            alt={item.actor.name}
                          />
                        )}
                        <AvatarFallback className="text-[10px]">
                          {item.actor.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span>
                        <span className="font-semibold text-foreground">
                          {item.actor.name}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          {meta.label}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                      {!item.readAt && (
                        <span className="size-2 rounded-full bg-primary" />
                      )}
                    </div>
                  </div>

                  {item.post && (item.post.content || item.post.movieTitle) && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.post.movieTitle
                        ? `[${item.post.movieTitle}] `
                        : ""}
                      {item.post.content ?? ""}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
