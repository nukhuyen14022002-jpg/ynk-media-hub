import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { db } from "@/lib/db";
import { CHANNEL_STATUS, PLATFORM, keys } from "@/lib/labels";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const data = await db.channel.findMany({ orderBy: { createdAt: "desc" } });
  return apiJson({ data });
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  platform: z.enum(keys(PLATFORM)),
  status: z.enum(keys(CHANNEL_STATUS)).default("ACTIVE"),
  url: z.string().url().optional(),
  topic: z.string().max(200).optional(),
  description: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);
  const created = await db.channel.create({ data: parsed.data });
  return apiJson({ data: created }, 201);
}
