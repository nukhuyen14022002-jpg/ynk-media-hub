import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { runAiCompletion } from "@/modules/ai";

const bodySchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, "Vui lòng nhập nội dung").max(8000),
  includeContext: z.boolean().default(true),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return apiJson({ error: "Dữ liệu JSON không hợp lệ" }, 400);
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);

  const { message, includeContext } = parsed.data;
  let conversationId = parsed.data.conversationId;

  if (conversationId) {
    const exists = await db.aiConversation.findFirst({ where: { id: conversationId, userId: owner.id } });
    if (!exists) conversationId = undefined;
  }

  if (!conversationId) {
    const conv = await db.aiConversation.create({
      data: { userId: owner.id, title: message.slice(0, 60) },
    });
    conversationId = conv.id;
  }

  await db.aiMessage.create({ data: { conversationId, role: "user", content: message } });

  const history = await db.aiMessage.findMany({
    where: { conversationId },
    orderBy: { createdAt: "asc" },
    take: 20,
  });

  try {
    const res = await runAiCompletion(
      history.map((m) => ({ role: m.role, content: m.content })),
      includeContext,
    );
    const saved = await db.aiMessage.create({
      data: { conversationId, role: "assistant", content: res.reply },
    });
    await db.aiUsageLog.create({
      data: {
        provider: res.provider,
        model: res.model,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        costUsd: res.costUsd,
      },
    });
    return apiJson({
      conversationId,
      message: saved,
      provider: res.provider,
      model: res.model,
    });
  } catch (e: unknown) {
    return apiJson({ error: e instanceof Error ? e.message : "Không gọi được AI" }, 502);
  }
}
