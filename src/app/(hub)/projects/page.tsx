import Link from "next/link";
import { ActionForm } from "@/components/form";
import { ProjectFields } from "@/components/project-fields";
import { Badge, Card, Empty, ProgressBar, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { today, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { PRIORITY, PROJECT_STATUS, priorityTone, statusTone } from "@/lib/labels";
import { saveProject } from "@/modules/projects";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const status = q.status && q.status in PROJECT_STATUS ? (q.status as keyof typeof PROJECT_STATUS) : undefined;
  const channelId = q.channel || undefined;

  const [channels, projects] = await Promise.all([
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.project.findMany({
      where: {
        status,
        ...(channelId ? { channels: { some: { channelId } } } : {}),
      },
      include: {
        channels: { include: { channel: { select: { id: true, name: true } } } },
        tasks: { select: { status: true } },
        transactions: { where: { type: "EXPENSE" }, select: { amount: true } },
        _count: { select: { contents: true, tasks: true, documents: true } },
      },
      orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    }),
  ]);

  const activeCount = projects.filter((p) => p.status === "ACTIVE").length;
  const totalBudget = projects.reduce((s, p) => s + Number(p.budgetAmount ?? 0), 0);
  const totalSpent = projects.reduce((s, p) => s + p.transactions.reduce((a, t) => a + Number(t.amount), 0), 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Quản lý dự án</h1>
        <p className="text-sm text-muted">{projects.length} dự án · {activeCount} đang triển khai</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-sm text-muted">Tổng số dự án</p><p className="mt-1 text-2xl font-bold">{projects.length}</p></Card>
        <Card><p className="text-sm text-muted">Đang triển khai</p><p className="mt-1 text-2xl font-bold text-emerald-500">{activeCount}</p></Card>
        <Card><p className="text-sm text-muted">Tổng ngân sách</p><p className="mt-1 text-2xl font-bold">{vnd(totalBudget)}</p></Card>
        <Card><p className="text-sm text-muted">Đã chi thực tế</p><p className="mt-1 text-2xl font-bold">{vnd(totalSpent)}</p></Card>
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Thêm dự án mới</summary>
        <div className="mt-4">
          <ActionForm action={saveProject} submit="Tạo dự án">
            <ProjectFields channels={channels} />
          </ActionForm>
        </div>
      </details>

      <form className="flex flex-wrap items-end gap-3">
        <Select label="Trạng thái" name="status" defaultValue={status ?? ""} options={{ "": "Tất cả trạng thái", ...PROJECT_STATUS }} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={{ "": "Tất cả kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      {!projects.length ? (
        <Empty>Chưa có dự án nào. Bấm “+ Thêm dự án mới” để khởi tạo.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => {
            const doneTasks = p.tasks.filter((t) => t.status === "DONE").length;
            const pct = p.tasks.length ? Math.round((doneTasks / p.tasks.length) * 100) : p.status === "DONE" ? 100 : 0;
            const spent = p.transactions.reduce((a, t) => a + Number(t.amount), 0);
            const budget = Number(p.budgetAmount ?? 0);
            const overdue = !!p.deadline && p.deadline < today() && p.status !== "DONE" && p.status !== "CANCELLED";
            return (
              <Link key={p.id} href={`/projects/${p.id}`}>
                <Card className="flex h-full flex-col justify-between gap-3 transition hover:border-[#D4AF37]">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={statusTone(p.status)}>{PROJECT_STATUS[p.status]}</Badge>
                      <Badge tone={priorityTone(p.priority)}>{PRIORITY[p.priority]}</Badge>
                      {overdue && <Badge tone="danger">Quá hạn</Badge>}
                    </div>
                    <h2 className="text-lg font-semibold">{p.name}</h2>
                    {p.goal && <p className="line-clamp-2 text-sm text-muted">{p.goal}</p>}
                    {p.channels.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {p.channels.map(({ channel }) => (
                          <Badge key={channel.id} tone="gold">{channel.name}</Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2 border-t border-line pt-3 text-xs text-muted">
                    <div className="flex justify-between">
                      <span>Tiến độ công việc ({doneTasks}/{p.tasks.length})</span>
                      <span className="font-semibold text-fg">{pct}%</span>
                    </div>
                    <ProgressBar value={pct} danger={overdue} />
                    <div className="flex flex-wrap justify-between gap-2 pt-1">
                      <span>Nội dung: {p._count.contents} · Tài liệu: {p._count.documents}</span>
                      <span>Hạn: {vn(p.deadline)}</span>
                    </div>
                    {budget > 0 && (
                      <div className="flex justify-between">
                        <span>Ngân sách: {vnd(budget)}</span>
                        <span className={spent > budget ? "font-semibold text-red-500" : ""}>Chi: {vnd(spent)}</span>
                      </div>
                    )}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
