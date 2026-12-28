import { Area, Field, Select } from "@/components/ui";
import type { Task } from "@/generated/prisma/client";
import { iso } from "@/lib/dates";
import { PRIORITY, RECURRENCE, TASK_GROUP, TASK_STATUS } from "@/lib/labels";

export function TaskFields({
  t,
  channels,
  projects = [],
}: {
  t?: Task;
  channels: { id: string; name: string }[];
  projects?: { id: string; name: string }[];
}) {
  return (
    <>
      {t && <input type="hidden" name="id" value={t.id} />}
      <Field label="Tên công việc" name="title" required wide defaultValue={t?.title} />
      <Select label="Nhóm công việc" name="group" options={TASK_GROUP} defaultValue={t?.group} />
      <Select
        label="Kênh liên quan"
        name="channelId"
        options={{ "": "Không gắn kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }}
        defaultValue={t?.channelId ?? ""}
      />
      <Select
        label="Dự án liên quan"
        name="projectId"
        options={{ "": "Không gắn dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
        defaultValue={t?.projectId ?? ""}
      />
      <Select label="Mức ưu tiên" name="priority" options={PRIORITY} defaultValue={t?.priority ?? "MEDIUM"} />
      <Select label="Trạng thái" name="status" options={TASK_STATUS} defaultValue={t?.status} />
      <Select label="Lặp lại" name="recurrence" options={RECURRENCE} defaultValue={t?.recurrence} />
      <Field label="Ngày bắt đầu" name="startDate" type="date" defaultValue={iso(t?.startDate)} />
      <Field label="Deadline" name="deadline" type="date" defaultValue={iso(t?.deadline)} />
      <Field label="Tiến độ % (tự tính nếu có checklist)" name="progress" type="number" min={0} max={100} defaultValue={t?.progress ?? 0} />
      <Area label="Mô tả chi tiết" name="description" defaultValue={t?.description ?? ""} />
      <Area label="Ghi chú" name="notes" defaultValue={t?.notes ?? ""} />
    </>
  );
}
