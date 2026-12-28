import Link from "next/link";
import { AiChatClient } from "@/components/ai-chat";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { deleteConversation, getAiConfig, saveAiConfig } from "@/modules/ai";

export default async function AiPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const owner = await requireOwner();
  const activeId = (await searchParams).c;

  const [cfg, conversations, usage] = await Promise.all([
    getAiConfig(),
    db.aiConversation.findMany({
      where: { userId: owner.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    db.aiUsageLog.aggregate({
      _count: true,
      _sum: { inputTokens: true, outputTokens: true, costUsd: true },
    }),
  ]);

  const activeConv = activeId
    ? await db.aiConversation.findFirst({
        where: { id: activeId, userId: owner.id },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      })
    : null;

  const providerLabel =
    cfg.provider === "gemini"
      ? `Google Gemini (${cfg.model})`
      : cfg.provider === "openai"
        ? `OpenAI / Compatible (${cfg.model})`
        : "Trợ lý nội bộ YNK (không cần API key)";

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">AI Trợ lý điều hành & Sáng tạo nội dung</h1>
          <p className="text-sm text-muted">
            Tổng lượt gọi: {usage._count} · Tokens: {((usage._sum.inputTokens ?? 0) + (usage._sum.outputTokens ?? 0)).toLocaleString("vi-VN")} · Chi phí ước tính: ${Number(usage._sum.costUsd ?? 0).toFixed(4)}
          </p>
        </div>
        <Link href="/ai" className="btn">+ Cuộc trò chuyện mới</Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <div className="space-y-4">
          <Card title={`Lịch sử hội thoại (${conversations.length})`}>
            {conversations.length ? (
              <ul className="space-y-1.5 text-sm">
                {conversations.map((conv) => (
                  <li key={conv.id} className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 ${conv.id === activeConv?.id ? "bg-[#D4AF37]/20 font-semibold" : "hover:bg-bg"}`}>
                    <Link href={`/ai?c=${conv.id}`} className="min-w-0 flex-1 truncate">
                      {conv.title || "Hội thoại mới"}
                      <span className="block text-[10px] font-normal text-muted">{vnDateTime(conv.createdAt)}</span>
                    </Link>
                    <form action={deleteConversation}>
                      <input type="hidden" name="id" value={conv.id} />
                      <ConfirmButton message="Xóa cuộc trò chuyện này?" className="text-xs text-red-500">✕</ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Chưa có hội thoại nào.</Empty>
            )}
          </Card>

          <Card title="Cấu hình nhà cung cấp AI">
            <ActionForm action={saveAiConfig} submit="Lưu cấu hình AI" className="grid gap-2.5">
              <Select
                label="Nhà cung cấp"
                name="provider"
                defaultValue={cfg.provider}
                options={{
                  local: "Nội bộ YNK (Miễn phí)",
                  gemini: "Google Gemini API",
                  openai: "OpenAI / Tương thích",
                }}
              />
              <Field label="Model" name="model" defaultValue={cfg.model} placeholder="gemini-2.5-flash / gpt-4o-mini" />
              <Field label="API Key (mã hóa AES-256)" name="apiKey" type="password" placeholder={cfg.apiKeyEnc ? "Đã lưu (nhập mới để đổi)" : "Nhập API Key…"} />
              <Field label="Base URL (cho OpenAI-compatible)" name="baseUrl" defaultValue={cfg.baseUrl ?? ""} placeholder="https://api.openai.com/v1" />
            </ActionForm>
            <div className="mt-2">
              <Badge tone={cfg.provider === "local" ? "info" : "success"}>{providerLabel}</Badge>
            </div>
          </Card>
        </div>

        <Card title={activeConv ? activeConv.title ?? "Hội thoại AI" : "Cuộc trò chuyện mới"}>
          <AiChatClient
            key={activeConv?.id ?? "new"}
            conversationId={activeConv?.id}
            providerLabel={providerLabel}
            initialMessages={
              activeConv?.messages.map((m) => ({
                id: m.id,
                role: m.role,
                content: m.content,
                createdAt: m.createdAt.toISOString(),
              })) ?? []
            }
          />
        </Card>
      </div>
    </>
  );
}
