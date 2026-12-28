"use client";

import React, { useState, useTransition } from "react";
import { Plus, Copy, Check, Trash2, Sparkles, Palette } from "lucide-react";
import { saveCharactersList, type CharacterItem } from "@/modules/studio";

export default function CharacterBibleClient({ initialCharacters }: { initialCharacters: CharacterItem[] }) {
  const [characters, setCharacters] = useState<CharacterItem[]>(initialCharacters);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [form, setForm] = useState({
    name: "",
    series: "",
    avatar: "/brand/mark.png",
    basePrompt: "",
    seed: "",
    colorLut: "",
  });

  const persist = (next: CharacterItem[]) => {
    setCharacters(next);
    try {
      localStorage.setItem("ynk-characters", JSON.stringify(next));
    } catch {}
    startSave(async () => {
      await saveCharactersList(next);
    });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.basePrompt.trim()) return;
    const newItem: CharacterItem = {
      id: `char-${Date.now()}`,
      name: form.name.trim(),
      series: form.series.trim(),
      avatar: form.avatar.trim() || "/brand/mark.png",
      basePrompt: form.basePrompt.trim(),
      seed: form.seed.trim(),
      colorLut: form.colorLut.trim(),
    };
    persist([newItem, ...characters]);
    setForm({ name: "", series: "", avatar: "/brand/mark.png", basePrompt: "", seed: "", colorLut: "" });
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDelete = (id: string) => {
    persist(characters.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2">
            <Sparkles className="w-6 h-6" style={{ color: "var(--accent-primary)" }} />
            Character & Style Bible
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Lưu trữ nhân vật gốc, Base Prompt, Seed và bộ màu phim để giữ đồng nhất qua từng tập phim AI.
          </p>
        </div>
        {saving && <span className="text-xs text-muted">Đang đồng bộ database…</span>}
      </div>

      {/* Form thêm nhân vật */}
      <form
        onSubmit={handleAdd}
        className="p-5 rounded-2xl border grid grid-cols-1 md:grid-cols-2 gap-4"
        style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}
      >
        <input
          placeholder="Tên nhân vật (VD: Mèo Mun)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="px-3 py-2.5 rounded-xl border bg-transparent text-sm outline-none"
          style={{ borderColor: "var(--border-color)" }}
          required
        />
        <input
          placeholder="Series / Thể loại"
          value={form.series}
          onChange={(e) => setForm({ ...form, series: e.target.value })}
          className="px-3 py-2.5 rounded-xl border bg-transparent text-sm outline-none"
          style={{ borderColor: "var(--border-color)" }}
        />
        <input
          placeholder="Mã Seed (VD: 4829103)"
          value={form.seed}
          onChange={(e) => setForm({ ...form, seed: e.target.value })}
          className="px-3 py-2.5 rounded-xl border bg-transparent text-sm outline-none"
          style={{ borderColor: "var(--border-color)" }}
        />
        <input
          placeholder="Color Grading / LUT (VD: Teal & Orange)"
          value={form.colorLut}
          onChange={(e) => setForm({ ...form, colorLut: e.target.value })}
          className="px-3 py-2.5 rounded-xl border bg-transparent text-sm outline-none"
          style={{ borderColor: "var(--border-color)" }}
        />
        <input
          placeholder="Link ảnh tham chiếu (để mặc định /brand/mark.png nếu chưa có)"
          value={form.avatar}
          onChange={(e) => setForm({ ...form, avatar: e.target.value })}
          className="md:col-span-2 px-3 py-2.5 rounded-xl border bg-transparent text-sm outline-none"
          style={{ borderColor: "var(--border-color)" }}
        />
        <textarea
          placeholder="Base Character Prompt (dùng làm gốc cho mọi cảnh quay)..."
          value={form.basePrompt}
          onChange={(e) => setForm({ ...form, basePrompt: e.target.value })}
          className="md:col-span-2 px-3 py-2.5 rounded-xl border bg-transparent text-sm min-h-[80px] outline-none"
          style={{ borderColor: "var(--border-color)" }}
          required
        />
        <button
          type="submit"
          className="md:col-span-2 w-fit px-5 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 cursor-pointer transition hover:brightness-110"
          style={{ backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }}
        >
          <Plus className="w-4 h-4" /> Thêm nhân vật gốc
        </button>
      </form>

      {/* Danh sách nhân vật */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {characters.map((ch) => (
          <div
            key={ch.id}
            className="p-5 rounded-2xl border flex flex-col gap-3"
            style={{ backgroundColor: "var(--bg-card)", borderColor: "var(--border-color)", boxShadow: "var(--card-shadow)" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ch.avatar || "/brand/mark.png"}
                  alt={ch.name}
                  className="w-14 h-14 rounded-xl object-contain border p-1"
                  style={{ borderColor: "var(--border-color)" }}
                />
                <div>
                  <h3 className="font-bold text-base">{ch.name}</h3>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {ch.series || "Chưa gắn series"} • Seed: {ch.seed || "Random"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(ch.id)}
                className="p-2 rounded-lg opacity-60 hover:opacity-100 hover:text-red-500 cursor-pointer"
                title="Xóa nhân vật"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {ch.colorLut && (
              <div className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: "var(--accent-secondary)" }}>
                <Palette className="w-3.5 h-3.5" /> LUT: {ch.colorLut}
              </div>
            )}

            <div
              className="p-3 rounded-xl border text-xs leading-relaxed"
              style={{ borderColor: "var(--border-color)", backgroundColor: "rgba(128,128,128,0.08)" }}
            >
              {ch.basePrompt}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(ch.id, ch.basePrompt)}
              className="w-fit px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border cursor-pointer transition hover:opacity-80"
              style={{ borderColor: "var(--border-color)" }}
            >
              {copiedId === ch.id ? (
                <><Check className="w-3.5 h-3.5 text-emerald-500" /> Đã copy Prompt</>
              ) : (
                <><Copy className="w-3.5 h-3.5" /> Copy Base Prompt</>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
