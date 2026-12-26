"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL, useSession } from "@/lib/auth-client";
import { notificationsApi, type NotificationItem } from "@/lib/realtime";

interface RealtimeContextValue {
  socket: Socket | null;
  connected: boolean;
  unreadNotifications: number;
  setUnreadNotifications: React.Dispatch<React.SetStateAction<number>>;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  socket: null,
  connected: false,
  unreadNotifications: 0,
  setUnreadNotifications: () => {},
});

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    if (!userId) {
      setSocket(null);
      setConnected(false);
      setUnreadNotifications(0);
      return;
    }

    let cancelled = false;
    notificationsApi
      .unreadCount()
      .then((res) => {
        if (!cancelled) setUnreadNotifications(res.unreadCount);
      })
      .catch(() => {});

    const client = io(API_BASE_URL, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    client.on("connect", () => setConnected(true));
    client.on("disconnect", () => setConnected(false));
    client.on(
      "notification:new",
      (payload: { notification: NotificationItem; unreadCount: number }) => {
        setUnreadNotifications(payload.unreadCount);
      },
    );

    setSocket(client);

    return () => {
      cancelled = true;
      client.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [userId]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      unreadNotifications,
      setUnreadNotifications,
    }),
    [connected, socket, unreadNotifications],
  );

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  return useContext(RealtimeContext);
}
