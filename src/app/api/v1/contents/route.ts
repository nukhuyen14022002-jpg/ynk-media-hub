import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { CONTENT_STAGE, VARIANT_KIND, keys } from "@/lib/labels";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const data = await db.content.findMany({
    include: { channel: { select: { id: true, name: true } }, project: { select: { id: true, name: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return apiJson({ data });
}

const createSchema = z.object({
  code: z.string().trim().max(40).optional(),
  title: z.string().trim().min(1).max(200),
  channelId: z.string().optional(),
  projectId: z.string().optional(),
  variant: z.enum(keys(VARIANT_KIND)).default("ORIGINAL"),
  stage: z.enum(keys(CONTENT_STAGE)).default("IDEA"),
  topic: z.string().max(200).optional(),
  description: z.string().max(5000).optional(),
  keywords: z.array(z.string()).default([]),
  hashtags: z.array(z.string()).default([]),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);
  const code = parsed.data.code || `YNK-${todayISO().slice(0, 7).replace("-", "")}-${Date.now().toString().slice(-4)}`;
  const created = await db.content.create({ data: { ...parsed.data, code } });
  return apiJson({ data: created }, 201);
}
