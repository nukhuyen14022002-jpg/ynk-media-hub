"use client";

import React, { useEffect, useRef, useState } from "react";
import { Palette, Check } from "lucide-react";

const THEMES = [
  { id: "midnight", name: "Điện ảnh đêm", color: "#0B0F19", dot: "#F59E0B" },
  { id: "brutal", name: "Sáng tạo (Neo-Brutal)", color: "#F8F7F4", dot: "#7C3AED" },
  { id: "cyber", name: "Mộng mơ AI", color: "#130B24", dot: "#EC4899" },
  { id: "matcha", name: "Tối giản yên bình", color: "#F4F7F5", dot: "#4D7C0F" },
  { id: "sunset", name: "Hoàng hôn ấm", color: "#1A1412", dot: "#F97316" },
];

export default function MoodThemePicker() {
  const [theme, setTheme] = useState("midnight");
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem("ynk-mood-theme") || "midnight";
    setTheme(saved);
    document.documentElement.setAttribute("data-theme", saved);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const handleSelect = (id: string) => {
    setTheme(id);
    localStorage.setItem("ynk-mood-theme", id);
    document.documentElement.setAttribute("data-theme", id);
    setOpen(false);
  };

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium border transition cursor-pointer"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-color)",
          color: "var(--text-main)",
        }}
      >
        <Palette className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
        <span className="hidden sm:inline">Bảng Màu</span>
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-56 rounded-xl border p-2 z-50"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <p
            className="text-xs font-semibold px-2 py-1 mb-1 uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Màu sắc theo tâm trạng
          </p>
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleSelect(t.id)}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-sm hover:opacity-90 transition cursor-pointer"
              style={{
                backgroundColor:
                  theme === t.id ? "rgba(128,128,128,0.14)" : "transparent",
                color: "var(--text-main)",
              }}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className="w-4 h-4 rounded-full border border-white/20 flex items-center justify-center"
                  style={{ backgroundColor: t.color }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: t.dot }}
                  />
                </span>
                {t.name}
              </span>
              {theme === t.id && (
                <Check className="w-4 h-4" style={{ color: "var(--accent-primary)" }} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
