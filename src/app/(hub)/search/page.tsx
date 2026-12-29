import Link from "next/link";
import { Badge, Card, Empty } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireOwner();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const has = { contains: q, mode: "insensitive" as const };

  const [channels, projects, contents, tasks, docs, txs, aiTools] = q
    ? await Promise.all([
        db.channel.findMany({ where: { OR: [{ name: has }, { topic: has }, { description: has }] }, take: 15 }),
        db.project.findMany({ where: { OR: [{ name: has }, { goal: has }, { description: has }] }, take: 15 }),
        db.content.findMany({
          where: { OR: [{ code: has }, { title: has }, { topic: has }, { genre: has }, { description: has }] },
          take: 20,
        }),
        db.task.findMany({ where: { OR: [{ title: has }, { description: has }, { notes: has }] }, take: 20 }),
        db.document.findMany({ where: { OR: [{ title: has }, { folder: has }] }, take: 15 }),
        db.financialTransaction.findMany({ where: { OR: [{ category: has }, { note: has }] }, take: 15 }),
        db.aiTool.findMany({
          where: { isDeleted: false, OR: [{ name: has }, { category: has }, { description: has }] },
          take: 15,
        }),
      ])
    : [[], [], [], [], [], [], []];

  const hits = [
    ...channels.map((c) => ({ href: `/channels/${c.id}`, text: c.name, sub: c.topic ?? "", kind: "Kênh" })),
    ...projects.map((p) => ({ href: `/projects/${p.id}`, text: p.name, sub: p.goal ?? "", kind: "Dự án" })),
    ...contents.map((c) => ({ href: `/contents/${c.id}`, text: `${c.code} – ${c.title}`, sub: c.topic ?? "", kind: "Nội dung" })),
    ...tasks.map((t) => ({ href: `/tasks/${t.id}`, text: t.title, sub: t.description ?? "", kind: "Công việc" })),
    ...aiTools.map((a) => ({ href: `/ai-tools`, text: `${a.name} (${a.pricingType})`, sub: `${a.category} · ${a.description}`, kind: "Kho Công cụ AI" })),
    ...docs.map((d) => ({ href: `/api/files/${d.storageKey}`, text: d.title, sub: d.folder, kind: "Kho dữ liệu" })),
    ...txs.map((t) => ({ href: `/finance`, text: `${t.category} (${vnd(t.amount)})`, sub: t.note ?? "", kind: "Tài chính" })),
  ];

  return (
    <>
      <h1 className="text-2xl font-bold">Kết quả tìm kiếm cho “{q}” ({hits.length})</h1>
      {hits.length ? (
        <Card>
          <ul className="divide-y divide-line">
            {hits.map((h, i) => (
              <li key={`${h.href}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <Badge tone="gold" className="mr-2">{h.kind}</Badge>
                  <Link href={h.href} className="font-medium hover:underline">{h.text}</Link>
                  {h.sub && <p className="mt-0.5 truncate text-xs text-muted">{h.sub}</p>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Empty>Không tìm thấy kết quả phù hợp trong Kênh, Dự án, Nội dung, Công việc, Kho dữ liệu hoặc Tài chính.</Empty>
      )}
    </>
  );
}
