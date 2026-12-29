"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Bell, Clock, Loader2 } from "lucide-react";

type NotifRow = {
  id: string;
  type: string;
  title: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
};

type AlertRow = {
  id: string;
  contentId: string;
  type: string;
  severity: "info" | "warn" | "danger";
  title: string;
  message: string;
  link: string;
  step: number;
};

export default function NotificationBell({ initialUnreadCount }: { initialUnreadCount: number }) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [notifications, setNotifications] = useState<NotifRow[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setUnreadCount(initialUnreadCount);
  }, [initialUnreadCount]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const checkDeadlines = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications/check-deadlines", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUnreadCount(json.unreadCount ?? 0);
        setAlerts(json.alerts ?? []);
        setNotifications(json.notifications ?? []);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) void checkDeadlines();
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label="Thông báo & Cảnh báo deadline"
        className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition cursor-pointer"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: unreadCount > 0 ? "rgba(245, 158, 11, 0.55)" : "var(--border-color)",
          color: "var(--text-main)",
        }}
      >
        <Bell className="w-4 h-4" style={{ color: unreadCount > 0 ? "var(--accent-primary)" : "var(--text-main)" }} />
        {unreadCount > 0 && (
          <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border p-3 z-50 space-y-3"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--border-color)" }}>
            <span className="text-sm font-bold flex items-center gap-1.5">
              <Bell className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
              Thông báo ({unreadCount} chưa đọc)
            </span>
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="text-xs font-semibold hover:underline"
              style={{ color: "var(--accent-primary)" }}
            >
              Xem tất cả →
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Đang kiểm tra hạn nội dung…
            </div>
          ) : (
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {alerts.map((a) => (
                <Link
                  key={a.id}
                  href={a.link}
                  onClick={() => setOpen(false)}
                  className={`block rounded-xl border p-2.5 text-xs transition hover:brightness-110 ${
                    a.severity === "danger"
                      ? "border-red-500/40 bg-red-500/10 text-red-300"
                      : a.severity === "warn"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                        : "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {a.severity === "danger" ? (
                      <AlertTriangle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
                    ) : (
                      <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug">{a.message}</p>
                      <span className="mt-1 inline-block text-[11px] font-bold underline">
                        Mở nội dung ngay →
                      </span>
                    </div>
                  </div>
                </Link>
              ))}

              {notifications
                .filter((n) => !n.readAt && !alerts.some((a) => a.message === n.title))
                .slice(0, 6)
                .map((n) => (
                  <Link
                    key={n.id}
                    href={n.link ?? "/notifications"}
                    onClick={() => setOpen(false)}
                    className="block rounded-xl border p-2.5 text-xs transition hover:border-[#F59E0B]"
                    style={{ borderColor: "var(--border-color)" }}
                  >
                    <p className="font-medium leading-snug">{n.title}</p>
                  </Link>
                ))}

              {alerts.length === 0 && notifications.filter((n) => !n.readAt).length === 0 && (
                <p className="py-6 text-center text-xs text-muted">
                  Không có cảnh báo deadline hay thông báo chưa đọc!
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
