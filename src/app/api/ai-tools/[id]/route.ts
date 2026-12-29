import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { audit } from "@/lib/auth";
import { db } from "@/lib/db";

const updateSchema = z.object({
  category: z.string().trim().min(1, "Khâu sản xuất không được để trống").max(160).optional(),
  name: z.string().trim().min(1, "Tên công cụ không được để trống").max(250).optional(),
  url: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Đường dẫn phải bắt đầu bằng http:// hoặc https://")
    .transform((v) => (v === undefined ? undefined : v || null)),
  pricingType: z.enum(["Free", "Freemium", "Paid"]).optional(),
  description: z.string().trim().min(1, "Mô tả không được để trống").max(3000).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const { id } = await ctx.params;
  const existing = await db.aiTool.findUnique({ where: { id } });
  if (!existing) return apiJson({ error: "Không tìm thấy công cụ AI" }, 404);

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") {
    return apiJson({ error: "Dữ liệu không hợp lệ" }, 400);
  }

  if (body.action === "soft_delete") {
    const updated = await db.aiTool.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });
    await audit(owner.id, "SOFT_DELETE", "ai_tool", id);
    return apiJson({ data: updated });
  }

  if (body.action === "restore") {
    const updated = await db.aiTool.update({
      where: { id },
      data: { isDeleted: false, deletedAt: null },
    });
    await audit(owner.id, "RESTORE", "ai_tool", id);
    return apiJson({ data: updated });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return apiJson({ error: parsed.error.issues[0].message }, 400);
  }

  const updated = await db.aiTool.update({
    where: { id },
    data: parsed.data,
  });
  await audit(owner.id, "UPDATE", "ai_tool", id);
  return apiJson({ data: updated });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const { id } = await ctx.params;
  const existing = await db.aiTool.findUnique({ where: { id } });
  if (!existing) return apiJson({ error: "Không tìm thấy công cụ AI" }, 404);

  const force = new URL(req.url).searchParams.get("force") === "true";
  if (!existing.isDeleted && !force) {
    return apiJson(
      { error: "Chỉ có thể xóa vĩnh viễn công cụ đang nằm trong Thùng rác (hoặc xác nhận force=true)." },
      400,
    );
  }

  await db.aiTool.delete({ where: { id } });
  await audit(owner.id, "PERMANENT_DELETE", "ai_tool", id);
  return apiJson({ ok: true, id });
}
