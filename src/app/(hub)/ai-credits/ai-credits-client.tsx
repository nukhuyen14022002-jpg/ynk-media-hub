"use client";

import React, { useState, useTransition } from "react";
import { Cpu, Plus, Trash2 } from "lucide-react";
import { saveAiCreditsList, type ToolCredit } from "@/modules/studio";

export default function AiCreditsClient({ initialItems }: { initialItems: ToolCredit[] }) {
  const [items, setItems] = useState<ToolCredit[]>(initialItems);
  const [episodesCount, setEpisodesCount] = useState(4);
  const [saving, startSave] = useTransition();
  const [form, setForm] = useState({
    toolName: "",
    planName: "",
    monthlyCost: 0,
    usedCredits: 0,
    totalCredits: 1000,
    renewDate: "2027-01-30",
  });

  const persist = (next: ToolCredit[]) => {
    setItems(next);
    try {
      localStorage.setItem("ynk-ai-credits", JSON.stringify(next));
    } catch {}
    startSave(async () => {
      await saveAiCreditsList(next);
    });
  };

  const totalCost = items.reduce((s, i) => s + Number(i.monthlyCost || 0), 0);
  const costPerEpisode = episodesCount > 0 ? Math.round(totalCost / episodesCount) : 0;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.toolName.trim()) return;
    persist([{ id: `c-${Date.now()}`, ...form, toolName: form.toolName.trim(), planName: form.planName.trim() }, ...items]);
    setForm({ toolName: "", planName: "", monthlyCost: 0, usedCredits: 0, totalCredits: 1000, renewDate: "2027-01-30" });
  };

  const updateUsed = (id: string, value: number) => {
    persist(items.map((item) => (item.id === id ? { ...item, usedCredits: Math.max(0, value) } : item)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Cpu className="w-6 h-6" style={{ color: "var(--accent-secondary)" }} />
            Quản lý Credit & Gói AI
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Theo dõi credit đã dùng, ngày gia hạn và tính chi phí trung bình trên mỗi tập phim.
          </p>
        </div>
        {saving && <span className="text-xs text-muted">Đang đồng bộ database…</span>}
      </div>

      {/* KPI tổng quan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Tổng chi phí AI / tháng</p>
          <p className="text-2xl font-extrabold mt-1">{totalCost.toLocaleString("vi-VN")} đ</p>
        </div>
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Số tập sản xuất / tháng</p>
          <input
            type="number"
            min={1}
            value={episodesCount}
            onChange={(e) => setEpisodesCount(Math.max(1, Number(e.target.value)))}
            className="text-2xl font-extrabold mt-1 bg-transparent w-24 outline-none border-b"
            style={{ borderColor: "var(--border-color)" }}
          />
        </div>
        <div className="p-4 rounded-2xl border" style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>Chi phí TB / 1 tập phim</p>
          <p className="text-2xl font-extrabold mt-1" style={{ color: "var(--accent-primary)" }}>
            {costPerEpisode.toLocaleString("vi-VN")} đ
          </p>
        </div>
      </div>

      {/* Form thêm gói */}
      <form
        onSubmit={handleAdd}
        className="p-5 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3"
        style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}
      >
        <input placeholder="Công cụ (Kling...)" value={form.toolName} onChange={(e) => setForm({ ...form, toolName: e.target.value })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} required />
        <input placeholder="Gói (Standard...)" value={form.planName} onChange={(e) => setForm({ ...form, planName: e.target.value })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} />
        <input type="number" placeholder="Chi phí (VNĐ)" value={form.monthlyCost} onChange={(e) => setForm({ ...form, monthlyCost: Number(e.target.value) })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} />
        <input type="number" placeholder="Đã dùng" value={form.usedCredits} onChange={(e) => setForm({ ...form, usedCredits: Number(e.target.value) })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} />
        <input type="number" placeholder="Tổng credit" value={form.totalCredits} onChange={(e) => setForm({ ...form, totalCredits: Number(e.target.value) })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} />
        <input type="date" value={form.renewDate} onChange={(e) => setForm({ ...form, renewDate: e.target.value })} className="px-3 py-2 rounded-xl border bg-transparent text-sm outline-none" style={{ borderColor: "var(--border-color)" }} />
        <button type="submit" className="px-4 py-2 rounded-xl font-bold text-sm flex items-center justify-center gap-1.5 cursor-pointer transition hover:brightness-110" style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}>
          <Plus className="w-4 h-4" /> Thêm
        </button>
      </form>

      {/* Danh sách công cụ */}
      <div className="space-y-3">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.usedCredits / Math.max(1, item.totalCredits)) * 100));
          return (
            <div key={item.id} className="p-4 rounded-2xl border space-y-2.5" style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold">{item.toolName}</span>
                  {item.planName && (
                    <span className="text-xs ml-2 px-2 py-0.5 rounded-full border" style={{ borderColor: "var(--border-color)", color: "var(--text-muted)" }}>
                      {item.planName}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-semibold">{item.monthlyCost.toLocaleString("vi-VN")} đ/tháng</span>
                  <button type="button" onClick={() => persist(items.filter((i) => i.id !== item.id))} className="opacity-60 hover:opacity-100 hover:text-red-500 cursor-pointer" title="Xóa gói">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-500/20 overflow-hidden">
                <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: pct > 85 ? "#EF4444" : "var(--accent-secondary)" }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                <div className="flex items-center gap-2">
                  <span>Đã dùng:</span>
                  <input
                    type="number"
                    min={0}
                    value={item.usedCredits}
                    onChange={(e) => updateUsed(item.id, Number(e.target.value))}
                    aria-label={`Credit đã dùng của ${item.toolName}`}
                    className="w-24 rounded border bg-transparent px-2 py-0.5 text-xs font-semibold outline-none"
                    style={{ borderColor: "var(--border-color)", color: "var(--text-main)" }}
                  />
                  <span>/ {item.totalCredits.toLocaleString("vi-VN")} ({pct}%)</span>
                </div>
                <span>Gia hạn: {item.renewDate}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
