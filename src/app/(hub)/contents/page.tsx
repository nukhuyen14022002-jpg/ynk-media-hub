import Link from "next/link";
import { ContentFields } from "@/components/content-fields";
import { ActionForm } from "@/components/form";
import { Badge, Card, Empty, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { CONTENT_STAGE, VARIANT_KIND, statusTone } from "@/lib/labels";
import { saveContent } from "@/modules/contents";

export default async function ContentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const stage = q.stage && q.stage in CONTENT_STAGE ? (q.stage as keyof typeof CONTENT_STAGE) : undefined;
  const channelId = q.channel || undefined;
  const projectId = q.project || undefined;
  const mode = q.mode === "board" ? "board" : "list";

  const [channels, projects, contents] = await Promise.all([
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.content.findMany({
      where: { stage, channelId, projectId },
      include: {
        channel: { select: { name: true } },
        project: { select: { name: true } },
        _count: { select: { scripts: true, files: true, steps: true, variants: true } },
      },
      orderBy: [{ updatedAt: "desc" }],
    }),
  ]);

  const parents = contents.map((c) => ({ id: c.id, code: c.code, title: c.title }));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Quản lý nội dung</h1>
          <p className="text-sm text-muted">
            {contents.length} nội dung · {contents.filter((c) => c.stage === "PUBLISHED").length} đã xuất bản · Tổng chi phí SX: {vnd(contents.reduce((s, c) => s + Number(c.productionCost), 0))}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/contents?mode=list${stage ? `&stage=${stage}` : ""}${channelId ? `&channel=${channelId}` : ""}${projectId ? `&project=${projectId}` : ""}`} className={mode === "list" ? "btn" : "btn-ghost"}>
            Danh sách
          </Link>
          <Link href={`/contents?mode=board${stage ? `&stage=${stage}` : ""}${channelId ? `&channel=${channelId}` : ""}${projectId ? `&project=${projectId}` : ""}`} className={mode === "board" ? "btn" : "btn-ghost"}>
            Bảng tiến trình
          </Link>
        </div>
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Tạo nội dung mới</summary>
        <div className="mt-4">
          <ActionForm action={saveContent} submit="Tạo nội dung">
            <ContentFields channels={channels} projects={projects} parents={parents} defaultChannelId={channelId} defaultProjectId={projectId} />
          </ActionForm>
        </div>
      </details>

      <form className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="mode" value={mode} />
        <Select label="Giai đoạn" name="stage" defaultValue={stage ?? ""} options={{ "": "Tất cả giai đoạn", ...CONTENT_STAGE }} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={{ "": "Tất cả kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }} />
        <Select label="Dự án" name="project" defaultValue={projectId ?? ""} options={{ "": "Tất cả dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      {!contents.length ? (
        <Empty>Chưa có nội dung nào phù hợp bộ lọc. Bấm “+ Tạo nội dung mới” để bắt đầu sản xuất.</Empty>
      ) : mode === "board" ? (
        <div className="flex gap-3 overflow-x-auto pb-3">
          {Object.entries(CONTENT_STAGE).map(([st, label]) => {
            const list = contents.filter((c) => c.stage === st);
            return (
              <div key={st} className="w-64 shrink-0 rounded-xl border border-line p-2">
                <h3 className="px-1 pb-2 text-sm font-semibold">{label} ({list.length})</h3>
                <div className="space-y-2">
                  {list.map((c) => (
                    <Link key={c.id} href={`/contents/${c.id}`} className="card block !p-3 transition hover:border-[#D4AF37]">
                      <p className="font-mono text-[11px] text-muted">{c.code} · {VARIANT_KIND[c.variant]}</p>
                      <p className="mt-0.5 text-sm font-semibold">{c.title}</p>
                      <p className="mt-1 text-xs text-muted">{c.channel?.name ?? "Chưa gắn kênh"} · Đăng: {vn(c.plannedPublishOn)}</p>
                      <p className="mt-1 text-[11px] text-muted">Kịch bản: {c._count.scripts} · Tệp: {c._count.files} · Bước: {c._count.steps}</p>
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {contents.map((c) => (
            <Link key={c.id} href={`/contents/${c.id}`}>
              <Card className="flex h-full flex-col justify-between gap-2 transition hover:border-[#D4AF37]">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-mono text-xs text-muted">{c.code}</span>
                    <div className="flex gap-1">
                      <Badge tone="gold">{VARIANT_KIND[c.variant]}</Badge>
                      <Badge tone={statusTone(c.stage)}>{CONTENT_STAGE[c.stage]}</Badge>
                    </div>
                  </div>
                  <h2 className="text-base font-semibold">{c.title}</h2>
                  <p className="text-xs text-muted">
                    {c.channel?.name ?? "Chưa gắn kênh"}{c.project ? ` · Dự án: ${c.project.name}` : ""}
                  </p>
                  {c.hashtags.length > 0 && (
                    <p className="truncate text-xs text-blue-500">{c.hashtags.slice(0, 5).join(" ")}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
                  <span>Kịch bản: {c._count.scripts} · Tệp: {c._count.files} · Biến thể: {c._count.variants}</span>
                  <span>Dự kiến: {vn(c.plannedPublishOn)}</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
