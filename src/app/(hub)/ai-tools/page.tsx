import { ensureAiToolsSeeded } from "@/lib/ai-tools-seed";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import AiToolsClient, { type AiToolDto } from "./ai-tools-client";

export default async function AiToolsPage() {
  await requireOwner();
  await ensureAiToolsSeeded();

  const [active, trash] = await Promise.all([
    db.aiTool.findMany({ where: { isDeleted: false }, orderBy: [{ createdAt: "asc" }] }),
    db.aiTool.findMany({ where: { isDeleted: true }, orderBy: [{ deletedAt: "desc" }] }),
  ]);

  const serialize = (t: (typeof active)[number]): AiToolDto => ({
    id: t.id,
    category: t.category,
    name: t.name,
    url: t.url,
    pricingType: t.pricingType,
    description: t.description,
    isDeleted: t.isDeleted,
    deletedAt: t.deletedAt ? t.deletedAt.toISOString() : null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  });

  return (
    <AiToolsClient
      initialActive={active.map(serialize)}
      initialTrash={trash.map(serialize)}
    />
  );
}
