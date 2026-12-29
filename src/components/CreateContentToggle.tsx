"use client";

import React, { useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";

export default function CreateContentToggle({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  if (!open) {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Tạo nội dung mới
        </button>
      </div>
    );
  }

  return (
    <section
      className="card space-y-4"
      style={{ borderColor: "var(--accent-primary)" }}
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
        style={{ borderColor: "var(--border-color)" }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="btn-ghost !py-1.5 text-xs font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại
          </button>
          <h2 className="text-base font-bold">+ Tạo nội dung mới</h2>
        </div>
        <span className="text-xs text-muted">Mặc định bắt đầu ở Bước 1 (Ý tưởng)</span>
      </div>
      {children}
    </section>
  );
}
