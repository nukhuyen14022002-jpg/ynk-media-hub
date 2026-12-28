"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { nextOccurrence, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { date, optional, parse, required, type State } from "@/lib/forms";
import { PRIORITY, RECURRENCE, TASK_GROUP, TASK_STATUS, keys } from "@/lib/labels";
import { deleteStoredFile, saveUploadedFile } from "@/lib/storage";

const schema = z
  .object({
    title: required("Tên công việc"),
    group: z.enum(keys(TASK_GROUP)).default("CONTENT"),
    priority: z.enum(keys(PRIORITY)).default("MEDIUM"),
    status: z.enum(keys(TASK_STATUS)).default("TODO"),
    recurrence: z.enum(keys(RECURRENCE)).default("NONE"),
    channelId: z.string().default("").transform((v) => v || null),
    projectId: z.string().default("").transform((v) => v || null),
    description: optional().default(null),
    notes: optional().default(null),
    startDate: date.default(null),
    deadline: date.default(null),
    progress: z.coerce.number().int().min(0).max(100, "Tiến độ từ 0 đến 100").default(0),
  })
  .refine((t) => !t.startDate || !t.deadline || t.startDate <= t.deadline, "Deadline phải sau ngày bắt đầu");

const refresh = () => revalidatePath("/", "layout");

/** Đồng bộ completedAt, tiến độ và tạo lần lặp kế tiếp khi một việc vừa hoàn thành. */
async function onStatusChange(id: string, before: string) {
  await db.$transaction(async (tx) => {
    const t = await tx.task.findUniqueOrThrow({ where: { id }, include: { checklist: true } });
    if (t.status === before) return;
    await tx.taskHistory.create({
      data: { taskId: id, change: `Trạng thái: ${TASK_STATUS[before as keyof typeof TASK_STATUS]} → ${TASK_STATUS[t.status]}` },
    });
    if (t.status !== "DONE") {
      await tx.task.update({ where: { id }, data: { completedAt: null } });
      return;
    }
    await tx.task.update({ where: { id }, data: { completedAt: new Date(), progress: 100, recurrence: "NONE" } });
    if (t.recurrence === "NONE") return;
    const base = t.deadline ?? today();
    const deadline = nextOccurrence(base, t.recurrence);
    const shift = deadline.getTime() - base.getTime();
    await tx.task.create({
      data: {
        title: t.title, group: t.group, priority: t.priority, recurrence: t.recurrence,
        channelId: t.channelId, projectId: t.projectId, description: t.description, deadline,
        startDate: t.startDate ? new Date(t.startDate.getTime() + shift) : null,
        checklist: { create: t.checklist.map((c) => ({ label: c.label })) },
      },
    });
  });
}

export async function saveTask(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(schema, form);
  if (!data) return { error };
  if (id) {
    const before = await db.task.findUniqueOrThrow({ where: { id }, include: { checklist: true } });
    // Có checklist thì tiến độ tính theo checklist
    if (before.checklist.length) data.progress = before.progress;
    await db.task.update({ where: { id }, data: { ...data, history: { create: { change: "Cập nhật thông tin" } } } });
    await onStatusChange(id, before.status);
    await audit(owner.id, "UPDATE", "task", id);
  } else {
    const t = await db.task.create({ data: { ...data, status: "TODO", history: { create: { change: "Tạo công việc" } } } });
    if (data.status !== "TODO") {
      await db.task.update({ where: { id: t.id }, data: { status: data.status } });
      await onStatusChange(t.id, "TODO");
    }
    await audit(owner.id, "CREATE", "task", t.id);
  }
  refresh();
  return { ok: id ? "Đã lưu thay đổi" : "Đã thêm công việc" };
}

export async function setTaskStatus(id: string, status: string) {
  const owner = await requireOwner();
  const next = z.enum(keys(TASK_STATUS)).parse(status);
  const before = await db.task.findUniqueOrThrow({ where: { id } });
  await db.task.update({ where: { id }, data: { status: next } });
  await onStatusChange(id, before.status);
  await audit(owner.id, "STATUS", "task", id);
  refresh();
}

export async function deleteTask(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const task = await db.task.delete({ where: { id } });
  for (const key of task.attachments) await deleteStoredFile(key);
  await audit(owner.id, "DELETE", "task", id);
  refresh();
  redirect("/tasks");
}

async function syncProgress(taskId: string) {
  const t = await db.task.findUniqueOrThrow({ where: { id: taskId }, include: { checklist: true } });
  if (t.status === "DONE" || !t.checklist.length) return;
  const progress = Math.round((t.checklist.filter((c) => c.done).length / t.checklist.length) * 100);
  await db.task.update({ where: { id: taskId }, data: { progress } });
}

export async function addChecklist(_: State, form: FormData): Promise<State> {
  await requireOwner();
  const { data, error } = parse(z.object({ taskId: z.string().min(1), label: required("Nội dung") }), form);
  if (!data) return { error };
  await db.taskChecklist.create({ data });
  await syncProgress(data.taskId);
  refresh();
  return { ok: "Đã thêm" };
}

export async function checklistAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const item = await db.taskChecklist.findUniqueOrThrow({ where: { id } });
  if (form.get("op") === "delete") await db.taskChecklist.delete({ where: { id } });
  else await db.taskChecklist.update({ where: { id }, data: { done: !item.done } });
  await syncProgress(item.taskId);
  refresh();
}

export async function uploadTaskAttachment(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const taskId = String(form.get("taskId") ?? "");
  const file = form.get("file");
  if (!taskId) return { error: "Thiếu mã công việc" };
  if (!(file instanceof File) || !file.size) return { error: "Vui lòng chọn tệp đính kèm" };

  try {
    const stored = await saveUploadedFile(file, "tasks");
    const task = await db.task.findUniqueOrThrow({ where: { id: taskId } });
    await db.task.update({
      where: { id: taskId },
      data: {
        attachments: [...task.attachments, stored.storageKey],
        history: { create: { change: `Đính kèm tệp: ${stored.fileName}` } },
      },
    });
    await audit(owner.id, "ATTACH_FILE", "task", taskId);
    refresh();
    return { ok: `Đã đính kèm ${stored.fileName}` };
  } catch (e: unknown) {
    return { error: e instanceof Error ? e.message : "Không thể tải tệp lên" };
  }
}

export async function deleteTaskAttachment(form: FormData) {
  const owner = await requireOwner();
  const taskId = String(form.get("taskId"));
  const storageKey = String(form.get("storageKey"));
  const task = await db.task.findUniqueOrThrow({ where: { id: taskId } });
  await db.task.update({
    where: { id: taskId },
    data: {
      attachments: task.attachments.filter((a) => a !== storageKey),
      history: { create: { change: "Gỡ một tệp đính kèm" } },
    },
  });
  await deleteStoredFile(storageKey);
  await audit(owner.id, "DETACH_FILE", "task", taskId);
  refresh();
}
