import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, ConfirmButton } from "@/components/form";
import { TaskFields } from "@/components/task-fields";
import { Card, Empty } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { isOverdue } from "@/lib/dates";
import { db } from "@/lib/db";
import { addChecklist, checklistAction, deleteTask, deleteTaskAttachment, saveTask, uploadTaskAttachment } from "@/modules/tasks";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const [t, channels, projects] = await Promise.all([
    db.task.findUnique({
      where: { id },
      include: {
        channel: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
        checklist: { orderBy: { createdAt: "asc" } },
        history: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    }),
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!t) notFound();

  return (
    <>
      <div>
        <Link href="/tasks" className="text-xs text-muted hover:underline">← Tất cả công việc</Link>
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className={isOverdue(t) ? "font-semibold text-red-500" : "text-muted"}>
          Tiến độ {t.progress}%{isOverdue(t) && " · Quá hạn"}
          {t.project && <> · Dự án: <Link href={`/projects/${t.project.id}`} className="underline">{t.project.name}</Link></>}
          {t.channel && <> · Kênh: <Link href={`/channels/${t.channel.id}`} className="underline">{t.channel.name}</Link></>}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Checklist">
          <ul className="mb-3 space-y-2">
            {t.checklist.map((c) => (
              <li key={c.id}>
                <form action={checklistAction} className="flex items-center gap-2 text-sm">
                  <input type="hidden" name="id" value={c.id} />
                  <button name="op" value="toggle" className="btn-ghost !px-2 !py-0.5" aria-label={c.done ? "Bỏ đánh dấu" : "Đánh dấu xong"}>{c.done ? "✓" : "○"}</button>
                  <span className={`flex-1 ${c.done ? "text-muted line-through" : ""}`}>{c.label}</span>
                  <button name="op" value="delete" className="text-red-500">Xóa</button>
                </form>
              </li>
            ))}
          </ul>
          <ActionForm action={addChecklist} submit="Thêm mục" className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="taskId" value={t.id} />
            <input className="input max-w-md" name="label" placeholder="Việc nhỏ cần làm" aria-label="Mục checklist" required />
          </ActionForm>
        </Card>

        <Card title={`Tệp đính kèm (${t.attachments.length})`}>
          {t.attachments.length ? (
            <ul className="mb-3 divide-y divide-line text-sm">
              {t.attachments.map((key) => {
                const name = key.split("/").pop() ?? key;
                return (
                  <li key={key} className="flex items-center justify-between gap-2 py-2">
                    <a href={`/api/files/${key}`} className="truncate text-blue-500 hover:underline">{name}</a>
                    <div className="flex items-center gap-2">
                      <a href={`/api/files/${key}?download=1`} className="text-xs text-muted hover:underline">Tải</a>
                      <form action={deleteTaskAttachment}>
                        <input type="hidden" name="taskId" value={t.id} />
                        <input type="hidden" name="storageKey" value={key} />
                        <button className="text-xs text-red-500 hover:underline">Xóa</button>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mb-3"><Empty>Chưa có tệp đính kèm nào.</Empty></div>
          )}
          <ActionForm action={uploadTaskAttachment} submit="Tải tệp lên" className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="taskId" value={t.id} />
            <input type="file" name="file" className="input max-w-xs" required />
          </ActionForm>
        </Card>
      </div>

      <Card title="Thông tin công việc">
        <ActionForm action={saveTask} submit="Lưu thay đổi">
          <TaskFields t={t} channels={channels} projects={projects} />
        </ActionForm>
      </Card>

      <Card title="Lịch sử cập nhật">
        <ul className="space-y-1 text-sm">
          {t.history.map((h) => (
            <li key={h.id}>
              <span className="text-muted">{h.createdAt.toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span> · {h.change}
            </li>
          ))}
        </ul>
      </Card>

      <form action={deleteTask}>
        <input type="hidden" name="id" value={t.id} />
        <ConfirmButton message={`Xóa công việc "${t.title}"? Không thể hoàn tác.`}>Xóa công việc</ConfirmButton>
      </form>
    </>
  );
}
