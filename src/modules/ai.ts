"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { isOverdue, today, todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { parse, vnd, type State } from "@/lib/forms";

export type AiConfig = {
  provider: "local" | "gemini" | "openai";
  model: string;
  baseUrl?: string;
  apiKeyEnc?: string;
};

export async function getAiConfig(): Promise<AiConfig> {
  const row = await db.systemSetting.findUnique({ where: { key: "ai_config" } });
  const val = (row?.value ?? {}) as Partial<AiConfig>;
  if (val.provider === "gemini" || val.provider === "openai" || val.provider === "local") {
    return {
      provider: val.provider,
      model: val.model || (val.provider === "gemini" ? "gemini-2.5-flash" : val.provider === "openai" ? "gpt-4o-mini" : "ynk-local-analyst"),
      baseUrl: val.baseUrl,
      apiKeyEnc: val.apiKeyEnc,
    };
  }
  if (process.env.GEMINI_API_KEY) {
    return { provider: "gemini", model: process.env.GEMINI_MODEL || "gemini-2.5-flash" };
  }
  if (process.env.OPENAI_API_KEY) {
    return { provider: "openai", model: process.env.OPENAI_MODEL || "gpt-4o-mini", baseUrl: process.env.OPENAI_BASE_URL };
  }
  return { provider: "local", model: "ynk-local-analyst" };
}

export async function saveAiConfig(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      provider: z.enum(["local", "gemini", "openai"]),
      model: z.string().trim().max(100).default(""),
      baseUrl: z.string().trim().max(300).default(""),
      apiKey: z.string().trim().max(500).default(""),
    }),
    form,
  );
  if (!data) return { error };

  const current = await getAiConfig();
  const apiKeyEnc = data.apiKey ? encryptSecret(data.apiKey) : current.apiKeyEnc;
  const model =
    data.model ||
    (data.provider === "gemini" ? "gemini-2.5-flash" : data.provider === "openai" ? "gpt-4o-mini" : "ynk-local-analyst");

  await db.systemSetting.upsert({
    where: { key: "ai_config" },
    create: { key: "ai_config", value: { provider: data.provider, model, baseUrl: data.baseUrl || undefined, apiKeyEnc } },
    update: { value: { provider: data.provider, model, baseUrl: data.baseUrl || undefined, apiKeyEnc } },
  });
  await audit(owner.id, "UPDATE_AI_CONFIG", "system_settings", "ai_config");
  revalidatePath("/", "layout");
  return { ok: "Đã lưu cấu hình AI trợ lý" };
}

export async function deleteConversation(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.aiConversation.deleteMany({ where: { id, userId: owner.id } });
  revalidatePath("/ai");
}

export async function saveAiOutputAsContent(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const title = String(form.get("title") ?? "").trim().slice(0, 180) || "Ý tưởng từ AI trợ lý";
  const body = String(form.get("body") ?? "").trim();
  if (!body) return { error: "Nội dung trống" };

  const ym = todayISO().slice(0, 7).replace("-", "");
  const code = `YNK-${ym}-AI${Date.now().toString().slice(-3)}`;
  const content = await db.content.create({
    data: {
      code,
      title,
      stage: "IDEA",
      description: body.slice(0, 500),
      scripts: { create: { version: 1, body } },
    },
  });
  await audit(owner.id, "AI_TO_CONTENT", "content", content.id);
  revalidatePath("/", "layout");
  return { ok: `Đã lưu thành Nội dung ${code} (kèm kịch bản v1)` };
}

export async function buildWorkspaceContext() {
  const [channels, projects, contents, tasks, tx] = await Promise.all([
    db.channel.findMany({ select: { name: true, platform: true, status: true, followers: true, views: true }, take: 15 }),
    db.project.findMany({ select: { name: true, status: true, deadline: true }, take: 10 }),
    db.content.findMany({ select: { code: true, title: true, stage: true }, orderBy: { updatedAt: "desc" }, take: 12 }),
    db.task.findMany({ select: { title: true, status: true, priority: true, deadline: true }, orderBy: { deadline: "asc" }, take: 20 }),
    db.financialTransaction.groupBy({ by: ["type"], _sum: { amount: true } }),
  ]);

  const income = Number(tx.find((t) => t.type === "INCOME")?._sum.amount ?? 0);
  const expense = Number(tx.find((t) => t.type === "EXPENSE")?._sum.amount ?? 0);
  const overdue = tasks.filter(isOverdue);

  return [
    `Ngày hiện tại (VN): ${todayISO()}`,
    `Kênh (${channels.length}): ${channels.map((c) => `${c.name} [${c.platform}, ${c.followers} followers, ${c.views} views]`).join("; ") || "Chưa có"}`,
    `Dự án (${projects.length}): ${projects.map((p) => `${p.name} [${p.status}]`).join("; ") || "Chưa có"}`,
    `Nội dung gần đây (${contents.length}): ${contents.map((c) => `${c.code} ${c.title} [${c.stage}]`).join("; ") || "Chưa có"}`,
    `Công việc mở: ${tasks.filter((t) => t.status !== "DONE").length}, Quá hạn: ${overdue.length} (${overdue.slice(0, 5).map((t) => t.title).join(", ") || "Không có"})`,
    `Tài chính tổng: Thu ${vnd(income)} | Chi ${vnd(expense)} | Lợi nhuận ${vnd(income - expense)}`,
  ].join("\n");
}

export async function runAiCompletion(
  history: { role: string; content: string }[],
  includeContext: boolean,
): Promise<{ reply: string; provider: string; model: string; inputTokens: number; outputTokens: number; costUsd: number }> {
  const cfg = await getAiConfig();
  const contextText = includeContext ? await buildWorkspaceContext() : "";
  const systemPrompt =
    "Bạn là Trợ lý AI điều hành của YNK MEDIA HUB (Slogan: Kiến Tạo Nội Dung – Dẫn Lối Thành Công). Trả lời bằng tiếng Việt rõ ràng, thực tế, có cấu trúc markdown ngắn gọn, tập trung vào sản xuất nội dung, tối ưu kênh YouTube/TikTok/Facebook, kịch bản, SEO và quản trị dự án media." +
    (contextText ? `\n\nDữ liệu thực tế hiện tại của hệ thống:\n${contextText}` : "");

  const resolveKey = () => {
    if (cfg.apiKeyEnc) {
      try {
        return decryptSecret(cfg.apiKeyEnc);
      } catch {
        return "";
      }
    }
    if (cfg.provider === "gemini") return process.env.GEMINI_API_KEY ?? "";
    if (cfg.provider === "openai") return process.env.OPENAI_API_KEY ?? "";
    return "";
  };

  const apiKey = resolveKey();

  if (cfg.provider === "gemini" && apiKey) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: history.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API lỗi HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const reply = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") || "AI không trả về nội dung.";
    const inputTokens = json.usageMetadata?.promptTokenCount ?? 0;
    const outputTokens = json.usageMetadata?.candidatesTokenCount ?? 0;
    const costUsd = (inputTokens * 0.00000015) + (outputTokens * 0.0000006);
    return { reply, provider: "gemini", model: cfg.model, inputTokens, outputTokens, costUsd };
  }

  if (cfg.provider === "openai" && apiKey) {
    const base = (cfg.baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: "system", content: systemPrompt },
          ...history.map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content })),
        ],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`OpenAI API lỗi HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const reply = json.choices?.[0]?.message?.content || "AI không trả về nội dung.";
    const inputTokens = json.usage?.prompt_tokens ?? 0;
    const outputTokens = json.usage?.completion_tokens ?? 0;
    const costUsd = (inputTokens * 0.00000015) + (outputTokens * 0.0000006);
    return { reply, provider: "openai", model: cfg.model, inputTokens, outputTokens, costUsd };
  }

  // Built-in smart local assistant (data-aware fallback when no external API key is configured)
  const lastUser = history.at(-1)?.content ?? "";
  const lower = lastUser.toLowerCase();
  const ctx = contextText || (await buildWorkspaceContext());
  const dateNow = today().toLocaleDateString("vi-VN");

  let reply = "";
  if (lower.includes("kịch bản") || lower.includes("script") || lower.includes("video")) {
    reply = [
      `### 🎬 Khung kịch bản đề xuất cho yêu cầu: "${lastUser}"`,
      "",
      "**1. Hook (0:00 – 0:15):** Mở bằng câu hỏi gây tò mò hoặc kết quả bất ngờ liên quan trực tiếp đến nỗi đau của người xem.",
      "**2. Bối cảnh & Lời hứa giá trị (0:15 – 0:45):** Nêu rõ người xem sẽ nhận được gì sau khi xem hết video.",
      "**3. Nội dung cốt lõi (3 luận điểm chính):**",
      "- *Phần 1:* Vấn đề thực tế & sai lầm phổ biến.",
      "- *Phần 2:* Quy trình / giải pháp từng bước có ví dụ minh họa trực quan (B-roll + chữ nổi bật).",
      "- *Phần 3:* Mẹo nâng cao giúp nhân đôi hiệu quả.",
      "**4. Tổng kết & Kêu gọi hành động (CTA):** Tóm tắt 1 câu nhớ lâu, mời bình luận câu hỏi và bấm theo dõi kênh.",
      "",
      "💡 *Mẹo:* Bạn có thể bấm **“Lưu thành nội dung”** bên dưới để chuyển ngay khung này thành Kịch bản v1 trong mục Quản lý nội dung, hoặc cấu hình **Gemini API / OpenAI API** ở góc phải để AI viết chi tiết theo từng lời thoại!",
    ].join("\n");
  } else if (lower.includes("tiêu đề") || lower.includes("hashtag") || lower.includes("seo")) {
    reply = [
      `### 🔍 Gợi ý Tiêu đề & SEO cho: "${lastUser}"`,
      "",
      "**5 công thức tiêu đề tỷ lệ click (CTR) cao:**",
      `1. [Số liệu] Bí mật giúp bạn làm chủ ${lastUser} trong 7 ngày`,
      `2. Đừng làm ${lastUser} theo cách cũ — Đây là quy trình mới năm 2026`,
      `3. Thực chiến từ A–Z: ${lastUser} cho người mới bắt đầu`,
      `4. 5 sai lầm khiến ${lastUser} mãi không hiệu quả (và cách sửa ngay)`,
      `5. Phân tích chi tiết: Vì sao ${lastUser} đang bùng nổ?`,
      "",
      "**Bộ Hashtag đề xuất:** `#YNKMediaHub #SangTaoNoiDung #YouTubeVN #TikTokVN #DigitalMedia`",
    ].join("\n");
  } else {
    reply = [
      `### 📊 Phân tích nhanh YNK Media Hub (${dateNow})`,
      "",
      "Dưới đây là bức tranh tổng quan trực tiếp từ dữ liệu hệ thống của bạn:",
      "",
      ...ctx.split("\n").map((l) => `- ${l}`),
      "",
      "**Đề xuất hành động ưu tiên:**",
      "1. Xử lý các công việc quá hạn / đến hạn hôm nay trong mục **Quản lý công việc**.",
      "2. Áp dụng quy trình sản xuất mẫu cho các nội dung đang ở giai đoạn *Ý tưởng / Kịch bản*.",
      "3. Kiểm tra lịch đăng trong tuần tại mục **Lịch sản xuất, xuất bản**.",
      "",
      "*(Đang chạy ở chế độ Trợ lý nội bộ không cần API Key. Để bật hội thoại AI nâng cao với Gemini hoặc OpenAI, hãy cấu hình API Key ở phần Cấu hình AI ngay trang này.)*",
    ].join("\n");
  }

  return {
    reply,
    provider: "local",
    model: "ynk-local-analyst",
    inputTokens: Math.ceil(lastUser.length / 4),
    outputTokens: Math.ceil(reply.length / 4),
    costUsd: 0,
  };
}
