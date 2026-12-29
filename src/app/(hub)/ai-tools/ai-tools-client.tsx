"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  LayoutGrid,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

export type AiToolDto = {
  id: string;
  category: string;
  name: string;
  url: string | null;
  pricingType: string;
  description: string;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const SUGGESTED_CATEGORIES = [
  "Viết kịch bản & Prompt",
  "Tạo ảnh gốc (Keyframes)",
  "Tạo video chuyển động (AI Video)",
  "Tạo giọng đọc tiếng Việt (VO)",
  "Tạo nhạc nền AI",
  "Cắt ghép, phụ đề & xuất video",
];

type ToastState = { id: number; type: "success" | "error"; message: string } | null;

type ConfirmState =
  | { kind: "single"; tool: AiToolDto }
  | { kind: "empty_trash"; count: number }
  | null;

function formatDeletedAt(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pricingBadgeStyle(pricing: string) {
  if (pricing === "Free") {
    return "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30";
  }
  if (pricing === "Freemium") {
    return "bg-amber-500/15 text-amber-400 border border-amber-500/30";
  }
  return "bg-rose-500/15 text-rose-400 border border-rose-500/30";
}

export default function AiToolsClient({
  initialActive,
  initialTrash,
}: {
  initialActive: AiToolDto[];
  initialTrash: AiToolDto[];
}) {
  const [activeTools, setActiveTools] = useState<AiToolDto[]>(initialActive);
  const [trashTools, setTrashTools] = useState<AiToolDto[]>(initialTrash);
  const [showTrash, setShowTrash] = useState(false);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [pricingFilter, setPricingFilter] = useState("");

  // Modal state for Add / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTool, setEditingTool] = useState<AiToolDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    category: SUGGESTED_CATEGORIES[0],
    name: "",
    url: "",
    pricingType: "Free" as "Free" | "Freemium" | "Paid",
    description: "",
  });

  // Confirmation dialog & toast
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const notify = (type: "success" | "error", message: string) => {
    const id = Date.now();
    setToast({ id, type, message });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 3800);
  };

  const refreshFromServer = async () => {
    const [resActive, resTrash] = await Promise.all([
      fetch("/api/ai-tools?trash=false", { cache: "no-store" }),
      fetch("/api/ai-tools?trash=true", { cache: "no-store" }),
    ]);
    if (resActive.ok) {
      const j = await resActive.json();
      setActiveTools(j.data ?? []);
    }
    if (resTrash.ok) {
      const j = await resTrash.json();
      setTrashTools(j.data ?? []);
    }
  };

  const openAddModal = () => {
    setEditingTool(null);
    setForm({
      category: categoryFilter || SUGGESTED_CATEGORIES[0],
      name: "",
      url: "",
      pricingType: "Free",
      description: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (tool: AiToolDto) => {
    setEditingTool(tool);
    setForm({
      category: tool.category,
      name: tool.name,
      url: tool.url ?? "",
      pricingType: (tool.pricingType === "Freemium" || tool.pricingType === "Paid" ? tool.pricingType : "Free"),
      description: tool.description,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const endpoint = editingTool ? `/api/ai-tools/${editingTool.id}` : "/api/ai-tools";
      const method = editingTool ? "PATCH" : "POST";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Không thể lưu công cụ AI");
        return;
      }
      await refreshFromServer();
      setModalOpen(false);
      notify("success", editingTool ? `Đã cập nhật "${form.name}"` : `Đã thêm công cụ "${form.name}"`);
    } catch {
      notify("error", "Mất kết nối tới máy chủ");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSoftDelete = async (tool: AiToolDto) => {
    setBusyId(tool.id);
    try {
      const res = await fetch(`/api/ai-tools/${tool.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "soft_delete" }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Không chuyển được vào thùng rác");
        return;
      }
      await refreshFromServer();
      notify("success", `Đã chuyển "${tool.name}" vào Thùng rác`);
    } catch {
      notify("error", "Mất kết nối tới máy chủ");
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (tool: AiToolDto) => {
    setBusyId(tool.id);
    try {
      const res = await fetch(`/api/ai-tools/${tool.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore" }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify("error", json.error || "Không khôi phục được công cụ");
        return;
      }
      await refreshFromServer();
      notify("success", `Đã khôi phục "${tool.name}" về danh sách chính`);
    } catch {
      notify("error", "Mất kết nối tới máy chủ");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmPermanentDelete = async () => {
    if (!confirmDialog) return;
    setSubmitting(true);
    try {
      if (confirmDialog.kind === "single") {
        const tool = confirmDialog.tool;
        const res = await fetch(`/api/ai-tools/${tool.id}`, { method: "DELETE" });
        const json = await res.json();
        if (!res.ok) {
          notify("error", json.error || "Không xóa vĩnh viễn được");
          return;
        }
        await refreshFromServer();
        notify("success", `Đã xóa vĩnh viễn "${tool.name}" khỏi hệ thống`);
      } else {
        const res = await fetch("/api/ai-tools?trash=true", { method: "DELETE" });
        const json = await res.json();
        if (!res.ok) {
          notify("error", json.error || "Không dọn sạch được thùng rác");
          return;
        }
        await refreshFromServer();
        notify("success", `Đã dọn sạch ${json.deletedCount ?? confirmDialog.count} mục trong Thùng rác`);
      }
      setConfirmDialog(null);
    } catch {
      notify("error", "Mất kết nối tới máy chủ");
    } finally {
      setSubmitting(false);
    }
  };

  const allCategories = useMemo(() => {
    const set = new Set<string>(SUGGESTED_CATEGORIES);
    for (const t of activeTools) set.add(t.category);
    return Array.from(set);
  }, [activeTools]);

  const filteredActive = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeTools.filter((t) => {
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (pricingFilter && t.pricingType !== pricingFilter) return false;
      if (q && !`${t.name} ${t.category} ${t.description}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeTools, search, categoryFilter, pricingFilter]);

  const groupedActive = useMemo(() => {
    const map = new Map<string, AiToolDto[]>();
    for (const t of filteredActive) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    // Keep suggested production workflow order first, then any custom categories
    const order = new Map<string, number>(SUGGESTED_CATEGORIES.map((c, i) => [c, i]));
    return Array.from(map.entries()).sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999));
  }, [filteredActive]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
            <Wrench className="w-6 h-6" style={{ color: "var(--accent-primary)" }} />
            Kho Công cụ AI
            <span
              className="text-xs font-semibold px-2.5 py-0.5 rounded-full border"
              style={{ borderColor: "var(--border-color)", color: "var(--text-muted)" }}
            >
              {activeTools.length} công cụ
            </span>
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
            Thư viện công cụ sản xuất phim & nội dung AI theo từng khâu: kịch bản, ảnh gốc, video AI, giọng đọc, nhạc nền và dựng phim.
          </p>
        </div>

        {/* 2 nút chính theo yêu cầu */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition hover:brightness-110 cursor-pointer"
            style={{
              backgroundColor: "var(--accent-primary)",
              color: "var(--accent-text)",
            }}
          >
            <Plus className="w-4 h-4" /> Thêm công cụ mới
          </button>

          <button
            type="button"
            onClick={() => setShowTrash((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer"
            style={{
              backgroundColor: showTrash ? "rgba(239, 68, 68, 0.14)" : "var(--bg-card)",
              borderColor: showTrash ? "rgba(239, 68, 68, 0.5)" : "var(--border-color)",
              color: showTrash ? "#F87171" : "var(--text-main)",
            }}
          >
            <Trash2 className="w-4 h-4" />
            Thùng rác ({trashTools.length})
          </button>
        </div>
      </div>

      {/* ================= GIAO DIỆN THÙNG RÁC ================= */}
      {showTrash ? (
        <section
          className="rounded-2xl border p-5 space-y-4"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "rgba(239, 68, 68, 0.35)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: "var(--border-color)" }}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowTrash(false)}
                className="btn-ghost !py-1.5 text-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Quay lại kho chính
              </button>
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Trash2 className="w-5 h-5 text-red-400" />
                  Thùng rác ({trashTools.length} mục)
                </h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  Bạn có thể khôi phục công cụ về lại danh sách chính hoặc xóa vĩnh viễn khỏi cơ sở dữ liệu.
                </p>
              </div>
            </div>

            {trashTools.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmDialog({ kind: "empty_trash", count: trashTools.length })}
                className="btn-danger text-xs font-semibold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Dọn sạch thùng rác
              </button>
            )}
          </div>

          {trashTools.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center" style={{ borderColor: "var(--border-color)" }}>
              <Trash2 className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-medium">Thùng rác đang trống</p>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Các công cụ bạn bấm xóa sẽ được giữ an toàn tại đây trước khi xóa vĩnh viễn.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {trashTools.map((tool) => (
                <div
                  key={tool.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-xl border p-4"
                  style={{
                    borderColor: "var(--border-color)",
                    backgroundColor: "rgba(128,128,128,0.04)",
                  }}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-xs font-semibold px-2.5 py-0.5 rounded-full"
                        style={{ backgroundColor: "rgba(245, 158, 11, 0.15)", color: "var(--accent-primary)" }}
                      >
                        {tool.category}
                      </span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${pricingBadgeStyle(tool.pricingType)}`}>
                        {tool.pricingType}
                      </span>
                      <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                        Đã xóa lúc: {formatDeletedAt(tool.deletedAt)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold">{tool.name}</h3>
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>{tool.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === tool.id}
                      onClick={() => handleRestore(tool)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Khôi phục
                    </button>
                    <button
                      type="button"
                      disabled={busyId === tool.id}
                      onClick={() => setConfirmDialog({ kind: "single", tool })}
                      className="btn-danger !py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa vĩnh viễn
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* ================= DANH SÁCH CHÍNH ================= */
        <>
          {/* Thanh tìm kiếm & bộ lọc */}
          <div
            className="flex flex-wrap items-center gap-3 rounded-2xl border p-3.5"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-color)",
              boxShadow: "var(--card-shadow)",
            }}
          >
            <div className="relative min-w-52 flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên công cụ, khâu sản xuất, cách dùng…"
                className="input !pl-9"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Lọc theo khâu sản xuất"
              className="input !w-auto min-w-48"
            >
              <option value="">Tất cả khâu sản xuất</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={pricingFilter}
              onChange={(e) => setPricingFilter(e.target.value)}
              aria-label="Lọc theo gói giá"
              className="input !w-auto"
            >
              <option value="">Mọi phân loại</option>
              <option value="Free">Free</option>
              <option value="Freemium">Freemium</option>
              <option value="Paid">Paid</option>
            </select>

            <div className="flex rounded-lg border p-0.5" style={{ borderColor: "var(--border-color)" }}>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "grid" ? "" : "opacity-60 hover:opacity-100"
                }`}
                style={
                  viewMode === "grid"
                    ? { backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }
                    : undefined
                }
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Thẻ
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  viewMode === "table" ? "" : "opacity-60 hover:opacity-100"
                }`}
                style={
                  viewMode === "table"
                    ? { backgroundColor: "var(--accent-primary)", color: "var(--accent-text)" }
                    : undefined
                }
              >
                <Table2 className="w-3.5 h-3.5" /> Bảng
              </button>
            </div>
          </div>

          {filteredActive.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed p-10 text-center"
              style={{ borderColor: "var(--border-color)" }}
            >
              <p className="text-sm font-medium">Không tìm thấy công cụ AI phù hợp.</p>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Thử đổi từ khóa lọc hoặc bấm “+ Thêm công cụ mới”.
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="space-y-6">
              {groupedActive.map(([category, items]) => (
                <section key={category} className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold flex items-center gap-2">
                      <span
                        className="inline-block w-2 h-2 rounded-full"
                        style={{ backgroundColor: "var(--accent-primary)" }}
                      />
                      {category}
                      <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>
                        ({items.length})
                      </span>
                    </h2>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {items.map((tool) => (
                      <article
                        key={tool.id}
                        className="rounded-2xl border p-5 flex flex-col justify-between gap-4 transition hover:border-[#F59E0B]"
                        style={{
                          backgroundColor: "var(--bg-card)",
                          borderColor: "var(--border-color)",
                          boxShadow: "var(--card-shadow)",
                        }}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-base font-bold leading-snug">{tool.name}</h3>
                            <span className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${pricingBadgeStyle(tool.pricingType)}`}>
                              {tool.pricingType}
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                            {tool.description}
                          </p>
                        </div>

                        <div
                          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                          style={{ borderColor: "var(--border-color)" }}
                        >
                          {tool.url ? (
                            <a
                              href={tool.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition hover:brightness-110"
                              style={{
                                backgroundColor: "var(--accent-primary)",
                                color: "var(--accent-text)",
                              }}
                            >
                              Mở công cụ <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>Chưa có link</span>
                          )}

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(tool)}
                              className="btn-ghost !px-2.5 !py-1.5 text-xs cursor-pointer"
                              title="Chỉnh sửa"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Sửa
                            </button>
                            <button
                              type="button"
                              disabled={busyId === tool.id}
                              onClick={() => handleSoftDelete(tool)}
                              className="btn-danger !px-2.5 !py-1.5 text-xs cursor-pointer disabled:opacity-50"
                              title="Chuyển vào thùng rác"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div
              className="rounded-2xl border overflow-x-auto"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
                boxShadow: "var(--card-shadow)",
              }}
            >
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase tracking-wider" style={{ borderColor: "var(--border-color)", color: "var(--text-muted)" }}>
                  <tr>
                    <th className="px-4 py-3">Khâu sản xuất</th>
                    <th className="px-4 py-3">Công cụ AI</th>
                    <th className="px-4 py-3">Phân loại</th>
                    <th className="px-4 py-3">Điểm mạnh & Cách dùng</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: "var(--border-color)" }}>
                  {filteredActive.map((tool) => (
                    <tr key={tool.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-medium whitespace-nowrap" style={{ color: "var(--accent-primary)" }}>
                        {tool.category}
                      </td>
                      <td className="px-4 py-3 font-semibold">{tool.name}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${pricingBadgeStyle(tool.pricingType)}`}>
                          {tool.pricingType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs max-w-md" style={{ color: "var(--text-muted)" }}>
                        {tool.description}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {tool.url && (
                            <a
                              href={tool.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-ghost !px-2.5 !py-1 text-xs"
                              title="Mở link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(tool)}
                            className="btn-ghost !px-2.5 !py-1 text-xs cursor-pointer"
                            title="Sửa"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === tool.id}
                            onClick={() => handleSoftDelete(tool)}
                            className="btn-danger !px-2.5 !py-1 text-xs cursor-pointer"
                            title="Chuyển vào thùng rác"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* ================= MODAL THÊM / SỬA CÔNG CỤ ================= */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !submitting && setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--accent-primary)",
              boxShadow: "var(--card-shadow)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold">
                {editingTool ? "Chỉnh sửa công cụ AI" : "Thêm công cụ AI mới"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <label className="label">
                Khâu sản xuất
                <input
                  className="input"
                  list="ai-tool-categories"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="VD: Tạo video chuyển động (AI Video)"
                />
                <datalist id="ai-tool-categories">
                  {allCategories.map((c) => <option key={c} value={c} />)}
                </datalist>
              </label>

              <label className="label">
                Tên công cụ AI
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Runway Gen-3 Alpha, Suno AI, HeyGen…"
                />
              </label>

              <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
                <label className="label">
                  Đường dẫn truy cập nhanh (URL)
                  <input
                    className="input"
                    type="url"
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                    placeholder="https://..."
                  />
                </label>

                <label className="label">
                  Phân loại giá
                  <select
                    className="input"
                    value={form.pricingType}
                    onChange={(e) => setForm({ ...form, pricingType: e.target.value as "Free" | "Freemium" | "Paid" })}
                  >
                    <option value="Free">Free</option>
                    <option value="Freemium">Freemium</option>
                    <option value="Paid">Paid</option>
                  </select>
                </label>
              </div>

              <label className="label">
                Điểm mạnh & Cách dùng free
                <textarea
                  className="input min-h-24"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Ghi chú mẹo dùng miễn phí, giới hạn credit mỗi ngày, điểm mạnh nổi bật…"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-ghost cursor-pointer"
                  disabled={submitting}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn cursor-pointer"
                >
                  {submitting ? "Đang lưu…" : editingTool ? "Lưu thay đổi" : "Thêm công cụ"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= HỘP THOẠI XÁC NHẬN XÓA VĨNH VIỄN ================= */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !submitting && setConfirmDialog(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-red-500/50 p-6 space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              boxShadow: "var(--card-shadow)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-red-500 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold">
                  {confirmDialog.kind === "single"
                    ? "Xác nhận xóa vĩnh viễn?"
                    : `Dọn sạch toàn bộ ${confirmDialog.count} mục trong Thùng rác?`}
                </h3>
                <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
                  {confirmDialog.kind === "single"
                    ? `Công cụ "${confirmDialog.tool.name}" sẽ bị xóa hẳn khỏi database và không thể khôi phục.`
                    : "Tất cả công cụ trong Thùng rác sẽ bị xóa hẳn khỏi database và không thể hoàn tác."}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmDialog(null)}
                className="btn-ghost cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmPermanentDelete}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-500 disabled:opacity-60 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                {submitting ? "Đang xóa…" : "Xóa vĩnh viễn"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TOAST THÔNG BÁO ================= */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${
            toast.type === "success"
              ? "border-emerald-500/40 bg-[#0F172A] text-emerald-300"
              : "border-red-500/40 bg-[#0F172A] text-red-300"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
