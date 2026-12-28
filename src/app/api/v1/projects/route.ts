import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { PRIORITY, PROJECT_STATUS, keys } from "@/lib/labels";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const data = await db.project.findMany({
    include: { channels: { include: { channel: { select: { id: true, name: true } } } } },
    orderBy: { createdAt: "desc" },
  });
  return apiJson({ data });
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  goal: z.string().max(2000).optional(),
  description: z.string().max(5000).optional(),
  budgetAmount: z.union([z.string(), z.number()]).optional(),
  priority: z.enum(keys(PRIORITY)).default("MEDIUM"),
  status: z.enum(keys(PROJECT_STATUS)).default("PLANNING"),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);
  const created = await db.project.create({
    data: {
      ...parsed.data,
      budgetAmount: parsed.data.budgetAmount !== undefined ? String(parsed.data.budgetAmount) : undefined,
    },
  });
  return apiJson({ data: created }, 201);
}
