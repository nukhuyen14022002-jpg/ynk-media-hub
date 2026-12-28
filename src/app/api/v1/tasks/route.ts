import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { PRIORITY, RECURRENCE, TASK_GROUP, TASK_STATUS, keys } from "@/lib/labels";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const data = await db.task.findMany({
    include: { checklist: true },
    orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
  });
  return apiJson({ data });
}

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  group: z.enum(keys(TASK_GROUP)).default("CONTENT"),
  priority: z.enum(keys(PRIORITY)).default("MEDIUM"),
  status: z.enum(keys(TASK_STATUS)).default("TODO"),
  recurrence: z.enum(keys(RECURRENCE)).default("NONE"),
  channelId: z.string().optional(),
  projectId: z.string().optional(),
  deadline: z.iso.date().optional(),
  description: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);
  const created = await db.task.create({
    data: {
      ...parsed.data,
      deadline: parsed.data.deadline ? new Date(parsed.data.deadline) : undefined,
      history: { create: { change: "Tạo công việc qua REST API" } },
    },
  });
  return apiJson({ data: created }, 201);
}
