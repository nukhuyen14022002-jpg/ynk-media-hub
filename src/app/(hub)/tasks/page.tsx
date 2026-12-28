import { ActionForm } from "@/components/form";
import { Kanban } from "@/components/kanban";
import { TaskFields } from "@/components/task-fields";
import { Card, Field, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { addDays, isOverdue, today, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { PRIORITY, TASK_GROUP } from "@/lib/labels";
import { saveTask } from "@/modules/tasks";

export default async function Tasks({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const group = q.group && q.group in TASK_GROUP ? (q.group as keyof typeof TASK_GROUP) : undefined;
  const projectId = q.project || undefined;
  const channelId = q.channel || undefined;
  const view = q.view ?? "all";

  const [channels, projects, all, week, month] = await Promise.all([
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.task.findMany({
      where: { group, projectId, channelId },
      include: { channel: { select: { name: true } }, project: { select: { name: true } } },
      orderBy: [{ deadline: "asc" }, { createdAt: "desc" }],
    }),
    db.task.count({ where: { status: "DONE", completedAt: { gte: addDays(today(), -6) } } }),
    db.task.count({ where: { status: "DONE", completedAt: { gte: addDays(today(), -29) } } }),
  ]);

  const soon = addDays(today(), 3);
  const tasks = all.filter((t) =>
    view === "today" ? t.status !== "DONE" && t.status !== "PAUSED" && ((t.deadline && t.deadline <= today()) || (t.startDate && t.startDate <= today()))
    : view === "soon" ? t.status !== "DONE" && t.status !== "PAUSED" && t.deadline && t.deadline >= today() && t.deadline <= soon
    : view === "overdue" ? isOverdue(t)
    : true,
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Quản lý công việc</h1>
          <p className="text-sm text-muted">Đã hoàn thành: {week} việc trong 7 ngày, {month} việc trong 30 ngày.</p>
        </div>
        <a href="/api/export?type=tasks" className="btn-ghost text-xs">⬇ Xuất CSV</a>
      </div>

      <Card title="Tạo nhanh">
        <ActionForm action={saveTask} submit="Thêm" className="grid gap-3 sm:grid-cols-[1fr_12rem]">
          <Field label="Tên công việc" name="title" required />
          <Field label="Deadline" name="deadline" type="date" />
        </ActionForm>
      </Card>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Thêm công việc đầy đủ</summary>
        <div className="mt-4">
          <ActionForm action={saveTask} submit="Thêm công việc">
            <TaskFields channels={channels} projects={projects} />
          </ActionForm>
        </div>
      </details>

      <form className="flex flex-wrap items-end gap-3">
        <Select label="Hiển thị" name="view" defaultValue={view} options={{ all: "Tất cả", today: "Hôm nay", soon: "Sắp đến hạn (3 ngày)", overdue: "Quá hạn" }} />
        <Select label="Nhóm" name="group" defaultValue={group ?? ""} options={{ "": "Tất cả nhóm", ...TASK_GROUP }} />
        <Select label="Dự án" name="project" defaultValue={projectId ?? ""} options={{ "": "Tất cả dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={{ "": "Tất cả kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      <Kanban
        items={tasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: PRIORITY[t.priority],
          priorityCode: t.priority,
          deadline: vn(t.deadline),
          overdue: isOverdue(t),
          progress: t.progress,
          tag: [t.project?.name, t.channel?.name].filter(Boolean).join(" · ") || undefined,
        }))}
      />
    </>
  );
}
