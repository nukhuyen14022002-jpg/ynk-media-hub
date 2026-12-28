import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton } from "@/components/form";
import { ProjectFields } from "@/components/project-fields";
import { Badge, Card, Empty, Field, ProgressBar } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { isOverdue, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatBytes, vnd } from "@/lib/forms";
import { CONTENT_STAGE, FILE_KIND, PRIORITY, PROJECT_STATUS, TASK_STATUS, priorityTone, statusTone } from "@/lib/labels";
import { deleteProject, saveProject } from "@/modules/projects";
import { saveTask } from "@/modules/tasks";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;

  const [p, channels] = await Promise.all([
    db.project.findUnique({
      where: { id },
      include: {
        channels: { include: { channel: true } },
        contents: { orderBy: { updatedAt: "desc" }, include: { channel: { select: { name: true } } } },
        tasks: { orderBy: [{ deadline: "asc" }, { createdAt: "desc" }] },
        transactions: { orderBy: { occurredOn: "desc" }, take: 20 },
        budgets: { orderBy: { periodStart: "desc" } },
        documents: { orderBy: { createdAt: "desc" } },
      },
    }),
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!p) notFound();

  const doneTasks = p.tasks.filter((t) => t.status === "DONE").length;
  const taskPct = p.tasks.length ? Math.round((doneTasks / p.tasks.length) * 100) : 0;
  const income = p.transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
  const expense = p.transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
  const prodCost = p.contents.reduce((s, c) => s + Number(c.productionCost), 0);
  const budget = Number(p.budgetAmount ?? 0);
  const budgetPct = budget > 0 ? Math.round((expense / budget) * 100) : 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link href="/projects" className="text-xs text-muted hover:underline">← Tất cả dự án</Link>
          <h1 className="text-2xl font-bold">{p.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={statusTone(p.status)}>{PROJECT_STATUS[p.status]}</Badge>
          <Badge tone={priorityTone(p.priority)}>{PRIORITY[p.priority]}</Badge>
          {p.channels.map(({ channel }) => (
            <Link key={channel.id} href={`/channels/${channel.id}`}>
              <Badge tone="gold">{channel.name}</Badge>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <p className="text-sm text-muted">Tiến độ công việc</p>
          <p className="mt-1 text-xl font-bold">{doneTasks}/{p.tasks.length} ({taskPct}%)</p>
          <div className="mt-2"><ProgressBar value={taskPct} /></div>
        </Card>
        <Card>
          <p className="text-sm text-muted">Ngân sách / Đã chi</p>
          <p className="mt-1 text-xl font-bold">{vnd(expense)}</p>
          <p className="text-xs text-muted">Ngân sách: {budget > 0 ? `${vnd(budget)} (${budgetPct}%)` : "Chưa đặt"}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Doanh thu / Lợi nhuận</p>
          <p className="mt-1 text-xl font-bold text-emerald-500">{vnd(income)}</p>
          <p className="text-xs text-muted">Lợi nhuận ròng: {vnd(income - expense)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Nội dung & Chi phí SX</p>
          <p className="mt-1 text-xl font-bold">{p.contents.length} nội dung</p>
          <p className="text-xs text-muted">Chi phí SX ghi nhận: {vnd(prodCost)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title={`Nội dung thuộc dự án (${p.contents.length})`}
          action={<Link href={`/contents?project=${p.id}`} className="btn-ghost !py-1 text-xs">Quản lý nội dung →</Link>}
        >
          {p.contents.length ? (
            <ul className="divide-y divide-line text-sm">
              {p.contents.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/contents/${c.id}`} className="font-medium hover:underline">
                      <span className="mr-2 font-mono text-xs text-muted">{c.code}</span>
                      {c.title}
                    </Link>
                    <p className="text-xs text-muted">{c.channel?.name ?? "Chưa gắn kênh"} · Dự kiến đăng: {vn(c.plannedPublishOn)}</p>
                  </div>
                  <Badge tone={statusTone(c.stage)}>{CONTENT_STAGE[c.stage]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Chưa có nội dung nào gắn với dự án này.</Empty>
          )}
        </Card>

        <Card title={`Công việc thuộc dự án (${p.tasks.length})`}>
          {p.tasks.length ? (
            <ul className="mb-3 divide-y divide-line text-sm">
              {p.tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <Link href={`/tasks/${t.id}`} className="font-medium hover:underline">{t.title}</Link>
                    <p className={`text-xs ${isOverdue(t) ? "text-red-500" : "text-muted"}`}>
                      {TASK_STATUS[t.status]} · Hạn: {vn(t.deadline)} · {t.progress}%
                    </p>
                  </div>
                  <Badge tone={priorityTone(t.priority)}>{PRIORITY[t.priority]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Chưa có công việc nào trong dự án.</Empty>
          )}
          <div className="mt-3 border-t border-line pt-3">
            <ActionForm action={saveTask} submit="Thêm việc nhanh" className="grid gap-2 sm:grid-cols-[1fr_10rem]">
              <input type="hidden" name="projectId" value={p.id} />
              <Field label="Thêm công việc cho dự án" name="title" required placeholder="Tên công việc…" />
              <Field label="Deadline" name="deadline" type="date" />
            </ActionForm>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title={`Tài liệu dự án (${p.documents.length})`}
          action={<Link href="/vault" className="btn-ghost !py-1 text-xs">Mở kho dữ liệu →</Link>}
        >
          {p.documents.length ? (
            <ul className="divide-y divide-line text-sm">
              {p.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <a href={`/api/files/${d.storageKey}`} className="font-medium hover:underline">{d.title}</a>
                    <p className="text-xs text-muted">{FILE_KIND[d.kind]} · {d.folder} · {formatBytes(d.sizeBytes)}</p>
                  </div>
                  <Badge>v{d.version}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Chưa có tài liệu gắn dự án này.</Empty>
          )}
        </Card>

        <Card
          title={`Giao dịch tài chính gần đây (${p.transactions.length})`}
          action={<Link href="/finance" className="btn-ghost !py-1 text-xs">Mở tài chính →</Link>}
        >
          {p.transactions.length ? (
            <ul className="divide-y divide-line text-sm">
              {p.transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium">{t.category}</p>
                    <p className="text-xs text-muted">{vn(t.occurredOn)}{t.note ? ` · ${t.note}` : ""}</p>
                  </div>
                  <span className={`font-semibold ${t.type === "INCOME" ? "text-emerald-500" : "text-red-500"}`}>
                    {t.type === "INCOME" ? "+" : "-"}{vnd(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Chưa có giao dịch tài chính nào gắn với dự án.</Empty>
          )}
        </Card>
      </div>

      <Card title="Chỉnh sửa thông tin dự án">
        <ActionForm action={saveProject} submit="Lưu thay đổi">
          <ProjectFields p={p} channels={channels} selectedChannelIds={p.channels.map((x) => x.channelId)} />
        </ActionForm>
      </Card>

      <form action={deleteProject}>
        <input type="hidden" name="id" value={p.id} />
        <ConfirmButton message={`Xóa dự án "${p.name}"? Các nội dung và công việc liên quan sẽ được giữ lại nhưng bỏ gắn dự án.`}>
          Xóa dự án
        </ConfirmButton>
      </form>
    </>
  );
}
