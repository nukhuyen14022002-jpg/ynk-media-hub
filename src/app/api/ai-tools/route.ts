import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { ensureAiToolsSeeded } from "@/lib/ai-tools-seed";
import { audit } from "@/lib/auth";
import { db } from "@/lib/db";

const createSchema = z.object({
  category: z.string().trim().min(1, "Vui lòng nhập khâu sản xuất").max(160),
  name: z.string().trim().min(1, "Vui lòng nhập tên công cụ").max(250),
  url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Đường dẫn phải bắt đầu bằng http:// hoặc https://")
    .transform((v) => v || null),
  pricingType: z.enum(["Free", "Freemium", "Paid"]).default("Free"),
  description: z.string().trim().min(1, "Vui lòng nhập điểm mạnh & cách dùng").max(3000),
});

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  await ensureAiToolsSeeded();

  const { searchParams } = new URL(req.url);
  const isTrash = searchParams.get("trash") === "true";

  const [data, activeCount, trashCount] = await Promise.all([
    db.aiTool.findMany({
      where: { isDeleted: isTrash },
      orderBy: isTrash
        ? [{ deletedAt: "desc" }, { updatedAt: "desc" }]
        : [{ createdAt: "asc" }],
    }),
    db.aiTool.count({ where: { isDeleted: false } }),
    db.aiTool.count({ where: { isDeleted: true } }),
  ]);

  return apiJson({ data, activeCount, trashCount });
}

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const body = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return apiJson({ error: parsed.error.issues[0].message }, 400);
  }

  const created = await db.aiTool.create({
    data: {
      category: parsed.data.category,
      name: parsed.data.name,
      url: parsed.data.url,
      pricingType: parsed.data.pricingType,
      description: parsed.data.description,
    },
  });

  await audit(owner.id, "CREATE", "ai_tool", created.id);
  return apiJson({ data: created }, 201);
}

export async function DELETE(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const { searchParams } = new URL(req.url);
  if (searchParams.get("trash") !== "true") {
    return apiJson({ error: "Chỉ hỗ trợ dọn sạch thùng rác (?trash=true)" }, 400);
  }

  const result = await db.aiTool.deleteMany({ where: { isDeleted: true } });
  await audit(owner.id, "EMPTY_TRASH", "ai_tool");
  return apiJson({ deletedCount: result.count });
}
