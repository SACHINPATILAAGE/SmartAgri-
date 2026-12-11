"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useWeather } from "@/context/WeatherContext";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  category: "weather" | "ai" | "booking" | "job" | "system";
  timestamp: string;
  read: boolean;
}

interface NotificationContextValue {
  notifications: AppNotification[];
  unreadCount: number;
  pushNotification: (n: Omit<AppNotification, "id" | "timestamp" | "read">) => void;
  markAllRead: () => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  notifications: [],
  unreadCount: 0,
  pushNotification: () => {},
  markAllRead: () => {},
});

const STORAGE_KEY = "krishisetu_notifications";

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { weather } = useWeather();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        setNotifications(JSON.parse(raw));
        return;
      } catch {
        // ignore
      }
    }
    setNotifications([
      {
        id: "sys-welcome",
        title: "KrishiSetu Platform Ready",
        message: "All 5 AI & Maharashtra DSS services are online.",
        category: "system",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        read: false,
      },
    ]);
  }, []);

  // Merge live Open-Meteo weather alerts once per alert id
  useEffect(() => {
    if (!weather?.alerts?.length) return;
    setNotifications((prev) => {
      const existingIds = new Set(prev.map((x) => x.id));
      const newOnes = weather.alerts
        .filter((a) => !existingIds.has(a.id))
        .map((a) => ({
          id: a.id,
          title: a.title,
          message: a.detail,
          category: "weather" as const,
          timestamp: "Live",
          read: false,
        }));
      if (newOnes.length === 0) return prev;
      const merged = [...newOnes, ...prev].slice(0, 15);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      return merged;
    });
  }, [weather]);

  const pushNotification = useCallback(
    (n: Omit<AppNotification, "id" | "timestamp" | "read">) => {
      setNotifications((prev) => {
        const next: AppNotification[] = [
          {
            ...n,
            id: `notif-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            read: false,
          },
          ...prev,
        ].slice(0, 20);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    []
  );

  const markAllRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((x) => ({ ...x, read: true }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, pushNotification, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}

