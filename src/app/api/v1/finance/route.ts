import { z } from "zod";
import { apiJson, apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { TX_TYPE, keys } from "@/lib/labels";

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const data = await db.financialTransaction.findMany({ orderBy: { occurredOn: "desc" }, take: 200 });
  return apiJson({ data });
}

const createSchema = z.object({
  type: z.enum(keys(TX_TYPE)),
  category: z.string().trim().min(1).max(120),
  amount: z.union([z.number().positive(), z.string().regex(/^\d+$/)]),
  occurredOn: z.iso.date().default(todayISO()),
  note: z.string().max(1000).optional(),
  channelId: z.string().optional(),
  projectId: z.string().optional(),
});

export async function POST(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();
  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return apiJson({ error: parsed.error.issues[0].message }, 400);
  const created = await db.financialTransaction.create({
    data: {
      ...parsed.data,
      amount: String(parsed.data.amount),
      occurredOn: new Date(parsed.data.occurredOn),
    },
  });
  return apiJson({ data: created }, 201);
}
