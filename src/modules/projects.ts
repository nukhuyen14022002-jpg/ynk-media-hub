"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { date, moneyOptional, optional, parse, required, type State } from "@/lib/forms";
import { PRIORITY, PROJECT_STATUS, keys } from "@/lib/labels";

const schema = z
  .object({
    name: required("Tên dự án"),
    goal: optional(),
    description: optional(5000),
    budgetAmount: moneyOptional.default(null),
    startDate: date.default(null),
    deadline: date.default(null),
    priority: z.enum(keys(PRIORITY)).default("MEDIUM"),
    status: z.enum(keys(PROJECT_STATUS)).default("PLANNING"),
    results: optional(5000),
  })
  .refine((p) => !p.startDate || !p.deadline || p.startDate <= p.deadline, "Deadline phải sau ngày bắt đầu");

const refresh = () => revalidatePath("/", "layout");

export async function saveProject(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const channelIds = Array.from(
    new Set(form.getAll("channelIds").map((v) => String(v).trim()).filter(Boolean)),
  );
  const { data, error } = parse(schema, form);
  if (!data) return { error };

  const payload = {
    name: data.name,
    goal: data.goal,
    description: data.description,
    budgetAmount: data.budgetAmount,
    startDate: data.startDate,
    deadline: data.deadline,
    priority: data.priority,
    status: data.status,
    results: data.results,
  };

  let projectId = id;
  if (id) {
    await db.$transaction(async (tx) => {
      await tx.project.update({ where: { id }, data: payload });
      await tx.projectChannel.deleteMany({ where: { projectId: id } });
      if (channelIds.length) {
        await tx.projectChannel.createMany({
          data: channelIds.map((channelId) => ({ projectId: id, channelId })),
          skipDuplicates: true,
        });
      }
    });
    await audit(owner.id, "UPDATE", "project", id);
  } else {
    const created = await db.project.create({
      data: {
        ...payload,
        channels: channelIds.length
          ? { create: channelIds.map((channelId) => ({ channelId })) }
          : undefined,
      },
    });
    projectId = created.id;
    await audit(owner.id, "CREATE", "project", projectId);
  }

  refresh();
  return { ok: id ? "Đã lưu thay đổi dự án" : `Đã tạo dự án "${data.name}"` };
}

export async function deleteProject(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.project.delete({ where: { id } });
  await audit(owner.id, "DELETE", "project", id);
  refresh();
  redirect("/projects");
}
