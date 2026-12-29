import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { audit } from "@/lib/auth";
import { clampStep, stageToStep, stepToStage } from "@/lib/content-steps";
import { db } from "@/lib/db";
import { CONTENT_STAGE, keys } from "@/lib/labels";

const patchSchema = z.object({
  action: z.enum(["next_step"]).optional(),
  currentStep: z.coerce.number().int().min(1).max(5).optional(),
  stage: z.enum(keys(CONTENT_STAGE)).optional(),
  publishedUrl: z
    .string()
    .trim()
    .max(500)
    .nullable()
    .optional()
    .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Đường dẫn video phải bắt đầu bằng http:// hoặc https://")
    .transform((v) => (v === undefined ? undefined : v || null)),
  startDate: z
    .union([z.literal(""), z.null(), z.iso.date("Ngày bắt đầu không hợp lệ")])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? new Date(v) : null)),
  dueDate: z
    .union([z.literal(""), z.null(), z.iso.date("Deadline không hợp lệ")])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? new Date(v) : null)),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const { id } = await ctx.params;
  const existing = await db.content.findUnique({ where: { id } });
  if (!existing) return apiJson({ error: "Không tìm thấy nội dung" }, 404);

  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return apiJson({ error: parsed.error.issues[0].message }, 400);
  }

  const input = parsed.data;
  const data: Record<string, unknown> = {};

  if (input.action === "next_step") {
    const nextStep = clampStep(existing.currentStep + 1);
    data.currentStep = nextStep;
    data.stage = stepToStage(nextStep);
  } else if (input.currentStep !== undefined) {
    const step = clampStep(input.currentStep);
    data.currentStep = step;
    data.stage = input.stage ?? stepToStage(step);
  } else if (input.stage !== undefined) {
    data.stage = input.stage;
    data.currentStep = stageToStep(input.stage);
  }

  if (input.publishedUrl !== undefined) {
    data.publishedUrl = input.publishedUrl;
  }
  if (input.startDate !== undefined) {
    data.startDate = input.startDate;
    data.producedOn = input.startDate;
  }
  if (input.dueDate !== undefined) {
    data.dueDate = input.dueDate;
    data.plannedPublishOn = input.dueDate;
  }

  const updated = await db.content.update({ where: { id }, data });
  await audit(owner.id, "PROGRESS", "content", id);
  revalidatePath("/", "layout");

  return apiJson({ data: updated });
}
