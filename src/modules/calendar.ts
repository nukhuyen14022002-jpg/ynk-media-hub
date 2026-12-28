"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTimeVN, optional, parse, webUrl, type State } from "@/lib/forms";
import { PLATFORM, PUBLISH_STATUS, keys } from "@/lib/labels";

const refresh = () => revalidatePath("/", "layout");

export async function saveSchedule(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(
    z.object({
      contentId: z.string().min(1, "Chọn nội dung cần lên lịch"),
      platform: z.enum(keys(PLATFORM)),
      scheduledAt: dateTimeVN,
      status: z.enum(keys(PUBLISH_STATUS)).default("DRAFT"),
    }),
    form,
  );
  if (!data) return { error };

  if (id) {
    await db.publishingSchedule.update({
      where: { id },
      data: {
        contentId: data.contentId,
        platform: data.platform,
        scheduledAt: data.scheduledAt,
        status: data.status,
        confirmedAt: data.status === "PUBLISHED" ? new Date() : undefined,
      },
    });
    await audit(owner.id, "UPDATE", "publishing_schedule", id);
  } else {
    const row = await db.publishingSchedule.create({
      data: {
        contentId: data.contentId,
        platform: data.platform,
        scheduledAt: data.scheduledAt,
        status: data.status,
        confirmedAt: data.status === "PUBLISHED" ? new Date() : null,
      },
    });
    await db.content.updateMany({
      where: { id: data.contentId, stage: { in: ["COMPLETED", "REVIEW", "EDITING"] } },
      data: { stage: "SCHEDULED" },
    });
    await audit(owner.id, "CREATE", "publishing_schedule", row.id);
  }
  refresh();
  return { ok: id ? "Đã cập nhật lịch xuất bản" : "Đã tạo lịch xuất bản" };
}

export async function updateScheduleStatus(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const status = z.enum(keys(PUBLISH_STATUS)).parse(String(form.get("status")));
  const schedule = await db.publishingSchedule.update({
    where: { id },
    data: {
      status,
      confirmedAt: status === "PUBLISHED" || status === "MANUAL" || status === "UPLOADING" ? new Date() : undefined,
    },
  });
  if (status === "PUBLISHED" || status === "MANUAL") {
    await db.content.update({ where: { id: schedule.contentId }, data: { stage: "PUBLISHED" } });
  }
  await audit(owner.id, "STATUS", "publishing_schedule", id);
  refresh();
}

export async function savePlatformPost(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      scheduleId: z.string().min(1),
      externalId: optional(120).default(null),
      url: webUrl.default(null),
      views: z.coerce.number().int().min(0).default(0),
      likes: z.coerce.number().int().min(0).default(0),
      comments: z.coerce.number().int().min(0).default(0),
      error: optional(500).default(null),
    }),
    form,
  );
  if (!data) return { error };

  const stats = { views: data.views, likes: data.likes, comments: data.comments };
  const now = new Date();
  const schedule = await db.publishingSchedule.findUniqueOrThrow({ where: { id: data.scheduleId } });

  await db.$transaction(async (tx) => {
    await tx.platformPost.upsert({
      where: { scheduleId: data.scheduleId },
      create: {
        scheduleId: data.scheduleId,
        externalId: data.externalId,
        url: data.url,
        publishedAt: data.error ? null : now,
        stats,
        error: data.error,
      },
      update: {
        externalId: data.externalId,
        url: data.url,
        publishedAt: data.error ? null : now,
        stats,
        error: data.error,
      },
    });
    await tx.publishingSchedule.update({
      where: { id: data.scheduleId },
      data: {
        status: data.error ? "FAILED" : "PUBLISHED",
        confirmedAt: schedule.confirmedAt ?? now,
      },
    });
    if (!data.error) {
      await tx.content.update({ where: { id: schedule.contentId }, data: { stage: "PUBLISHED" } });
    }
  });

  await audit(owner.id, "PUBLISH_POST", "publishing_schedule", data.scheduleId);
  refresh();
  return { ok: "Đã lưu thông tin bài đăng" };
}

export async function deleteSchedule(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.publishingSchedule.delete({ where: { id } });
  await audit(owner.id, "DELETE", "publishing_schedule", id);
  refresh();
}
