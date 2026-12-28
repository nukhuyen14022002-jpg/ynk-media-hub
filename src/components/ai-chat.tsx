"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveAiOutputAsContent } from "@/modules/ai";

type Msg = { id: string; role: string; content: string; createdAt: string };

const QUICK_PROMPTS = [
  "Phân tích tổng quan KPI, công việc và tài chính hiện tại của YNK Media Hub",
  "Viết khung kịch bản video YouTube 8 phút về ứng dụng AI trong sản xuất nội dung",
  "Gợi ý 5 tiêu đề CTR cao và bộ hashtag SEO cho video TikTok công nghệ",
  "Lập kế hoạch sản xuất và xuất bản nội dung cho tuần tới",
];

export function AiChatClient({
  conversationId: initialConvId,
  initialMessages,
  providerLabel,
}: {
  conversationId?: string;
  initialMessages: Msg[];
  providerLabel: string;
}) {
  const router = useRouter();
  const [convId, setConvId] = useState(initialConvId ?? "");
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [saving, startSave] = useTransition();

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || loading) return;
    setError("");
    setSavedNotice("");
    setLoading(true);
    const optimistic: Msg = { id: `tmp-${Date.now()}`, role: "user", content: clean, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: convId || undefined, message: clean, includeContext }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Có lỗi khi gửi tin nhắn AI");
      } else {
        setConvId(data.conversationId);
        setMessages((prev) => [...prev, data.message]);
        if (!initialConvId) router.replace(`/ai?c=${data.conversationId}`);
        else router.refresh();
      }
    } catch {
      setError("Mất kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  }

  function handleSaveContent(contentBody: string) {
    const title = prompt("Đặt tiêu đề cho nội dung mới:", "Kịch bản từ AI trợ lý");
    if (!title) return;
    startSave(async () => {
      const fd = new FormData();
      fd.set("title", title);
      fd.set("body", contentBody);
      const r = await saveAiOutputAsContent({}, fd);
      setSavedNotice(r.ok ?? r.error ?? "");
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Chế độ AI hiện tại: <strong className="text-fg">{providerLabel}</strong></span>
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={includeContext} onChange={(e) => setIncludeContext(e.target.checked)} />
          <span>Kèm dữ liệu thực tế từ hệ thống</span>
        </label>
      </div>

      <div className="max-h-[480px] min-h-[300px] space-y-3 overflow-y-auto rounded-xl border border-line bg-bg/40 p-3">
        {!messages.length ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm font-medium">Xin chào! Tôi là Trợ lý AI của YNK Media Hub.</p>
            <p className="text-xs text-muted">Chọn nhanh một gợi ý bên dưới hoặc nhập yêu cầu của bạn:</p>
            <div className="flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button key={q} type="button" onClick={() => send(q)} className="btn-ghost !py-1.5 text-left text-xs">
                  ✨ {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl p-3 text-sm ${
                m.role === "user"
                  ? "ml-auto max-w-[85%] bg-[#D4AF37]/20"
                  : "mr-auto max-w-[92%] border border-line bg-panel"
              }`}
            >
              <p className="mb-1 text-[11px] font-semibold text-muted">
                {m.role === "user" ? "Bạn" : "✨ YNK AI Trợ lý"}
              </p>
              <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
              {m.role === "assistant" && (
                <div className="mt-2 flex flex-wrap gap-2 border-t border-line pt-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveContent(m.content)}
                    className="btn-ghost !py-1 text-xs"
                  >
                    🎬 Lưu thành Nội dung & Kịch bản
                  </button>
                </div>
              )}
            </div>
          ))
        )}
        {loading && <p className="text-xs text-muted">✨ AI đang suy nghĩ…</p>}
      </div>

      {error && <p className="text-sm text-red-500">{error}</p>}
      {savedNotice && <p className="text-sm text-emerald-500">{savedNotice}</p>}

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          className="input flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập yêu cầu cho AI (viết kịch bản, tối ưu tiêu đề, phân tích KPI, lên kế hoạch)…"
          disabled={loading}
        />
        <button className="btn" disabled={loading || !input.trim()}>
          {loading ? "Đang gửi…" : "Gửi AI"}
        </button>
      </form>
    </div>
  );
}
