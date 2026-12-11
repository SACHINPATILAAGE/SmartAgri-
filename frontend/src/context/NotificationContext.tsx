"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useWeather } from "@/context/WeatherContext";
import { apiFetch, getStoredToken } from "@/lib/api";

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
  markAllRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue>({
  notifications: [],
  unreadCount: 0,
  pushNotification: () => {},
  markAllRead: async () => {},
  refreshNotifications: async () => {},
});

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { weather } = useWeather();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const refreshNotifications = useCallback(async () => {
    if (!user || !getStoredToken()) {
      setNotifications([]);
      return;
    }
    try {
      const res = await apiFetch("/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch {
      // ignore transient network errors
    }
  }, [user]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Only merge live weather alerts for Farmers
  useEffect(() => {
    if (!user || user.role !== "farmer" || !weather?.alerts?.length) return;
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
      return [...newOnes, ...prev].slice(0, 20);
    });
  }, [user, weather]);

  const pushNotification = useCallback(
    (n: Omit<AppNotification, "id" | "timestamp" | "read">) => {
      if (!user) return;
      setNotifications((prev) => [
        {
          ...n,
          id: `notif-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          read: false,
        },
        ...prev,
      ].slice(0, 20));
    },
    [user]
  );

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
    if (getStoredToken()) {
      try {
        await apiFetch("/notifications/read-all", { method: "POST" });
      } catch {
        // ignore
      }
    }
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, pushNotification, markAllRead, refreshNotifications }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
