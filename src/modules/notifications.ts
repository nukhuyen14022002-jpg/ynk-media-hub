"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { clampStep, getStepMeta, stageToStep } from "@/lib/content-steps";
import { addDays, iso, today, todayISO, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { PLATFORM } from "@/lib/labels";

const refresh = () => revalidatePath("/", "layout");

export type ContentAlert = {
  id: string;
  contentId: string;
  type: "CONTENT_START_DUE" | "CONTENT_DUE_SOON" | "CONTENT_OVERDUE";
  severity: "info" | "warn" | "danger";
  title: string;
  message: string;
  link: string;
  step: number;
};

/** Quét công việc, lịch xuất bản, ngân sách và tiến độ nội dung (bắt đầu làm / sắp deadline / quá hạn). */
export async function syncSmartNotifications(): Promise<ContentAlert[]> {
  const dayStr = todayISO();
  const now = new Date();
  const todayDate = today();
  const tomorrowDate = addDays(todayDate, 1);
  const in2Days = addDays(todayDate, 2);
  const in48h = new Date(now.getTime() + 48 * 3600_000);

  const [overdueTasks, soonTasks, upcomingSchedules, budgets, contents] = await Promise.all([
    db.task.findMany({
      where: { status: { notIn: ["DONE", "PAUSED"] }, deadline: { lt: todayDate } },
      select: { id: true, title: true, deadline: true },
      take: 20,
    }),
    db.task.findMany({
      where: { status: { notIn: ["DONE", "PAUSED"] }, deadline: { gte: todayDate, lte: tomorrowDate } },
      select: { id: true, title: true, deadline: true },
      take: 20,
    }),
    db.publishingSchedule.findMany({
      where: { status: { in: ["DRAFT", "AWAITING_CONFIRMATION"] }, scheduledAt: { gte: now, lte: in48h } },
      include: { content: { select: { title: true } } },
      take: 20,
    }),
    db.budget.findMany({
      where: { periodStart: { lte: todayDate }, periodEnd: { gte: todayDate } },
      include: { project: { select: { name: true } } },
    }),
    db.content.findMany({
      where: {
        stage: { notIn: ["PUBLISHED", "ANALYSIS"] },
        currentStep: { lt: 5 },
      },
      select: {
        id: true,
        code: true,
        title: true,
        stage: true,
        currentStep: true,
        startDate: true,
        producedOn: true,
        dueDate: true,
        plannedPublishOn: true,
      },
      orderBy: [{ dueDate: "asc" }, { plannedPublishOn: "asc" }],
      take: 100,
    }),
  ]);

  const toCreate: { type: string; title: string; link: string; dedupeKey: string }[] = [];
  const contentAlerts: ContentAlert[] = [];

  for (const t of overdueTasks) {
    toCreate.push({
      type: "OVERDUE_TASK",
      title: `Công việc quá hạn (${vn(t.deadline)}): ${t.title}`,
      link: `/tasks/${t.id}`,
      dedupeKey: `overdue:${t.id}:${dayStr}`,
    });
  }
  for (const t of soonTasks) {
    toCreate.push({
      type: "DUE_SOON",
      title: `Sắp đến hạn (${vn(t.deadline)}): ${t.title}`,
      link: `/tasks/${t.id}`,
      dedupeKey: `soon:${t.id}:${iso(t.deadline)}`,
    });
  }
  for (const s of upcomingSchedules) {
    toCreate.push({
      type: "UPCOMING_PUBLISH",
      title: `Sắp xuất bản lên ${PLATFORM[s.platform]}: ${s.content.title}`,
      link: `/calendar`,
      dedupeKey: `publish:${s.id}`,
    });
  }

  // Kiểm tra hạn bắt đầu & deadline cho các nội dung chưa xuất bản
  for (const c of contents) {
    const step = clampStep(c.currentStep || stageToStep(c.stage));
    const stepMeta = getStepMeta(step);
    const effStart = c.startDate ?? c.producedOn;
    const effDue = c.dueDate ?? c.plannedPublishOn;
    const link = `/contents/${c.id}`;

    // 1. Cảnh báo quá hạn deadline (đỏ - ưu tiên cao nhất)
    if (effDue && effDue < todayDate) {
      const msg = `GẤP: ${c.title} đã quá hạn deadline (${vn(effDue)})! Yêu cầu gấp rút hoàn thành ngay.`;
      contentAlerts.push({
        id: `overdue:${c.id}`,
        contentId: c.id,
        type: "CONTENT_OVERDUE",
        severity: "danger",
        title: c.title,
        message: msg,
        link,
        step,
      });
      toCreate.push({
        type: "CONTENT_OVERDUE",
        title: msg,
        link,
        dedupeKey: `content-overdue:${c.id}:${dayStr}`,
      });
      continue;
    }

    // 2. Nhắc sắp hết hạn deadline (còn <= 2 ngày)
    if (effDue && effDue >= todayDate && effDue <= in2Days) {
      const msg = `Sắp đến deadline ${vn(effDue)} cho ${c.title}! Bạn đã làm đến bước ${step}/5 (${stepMeta.label}) rồi, có cần tăng tốc hoàn thành không?`;
      contentAlerts.push({
        id: `soon:${c.id}`,
        contentId: c.id,
        type: "CONTENT_DUE_SOON",
        severity: "warn",
        title: c.title,
        message: msg,
        link,
        step,
      });
      toCreate.push({
        type: "CONTENT_DUE_SOON",
        title: msg,
        link,
        dedupeKey: `content-soon:${c.id}:${iso(effDue)}:${step}`,
      });
    }

    // 3. Nhắc đến ngày bắt đầu làm (khi vẫn ở bước 1 - Ý tưởng)
    if (effStart && effStart <= todayDate && step === 1) {
      const msg = `Hôm nay đến ngày bắt đầu làm: ${c.title}. Hãy bấm vào để bắt đầu!`;
      contentAlerts.push({
        id: `start:${c.id}`,
        contentId: c.id,
        type: "CONTENT_START_DUE",
        severity: "info",
        title: c.title,
        message: msg,
        link,
        step,
      });
      toCreate.push({
        type: "CONTENT_START_DUE",
        title: msg,
        link,
        dedupeKey: `content-start:${c.id}:${dayStr}`,
      });
    }
  }

  for (const b of budgets) {
    const spentAgg = await db.financialTransaction.aggregate({
      where: {
        type: "EXPENSE",
        occurredOn: { gte: b.periodStart, lte: b.periodEnd },
        ...(b.projectId ? { projectId: b.projectId } : {}),
        ...(b.category ? { category: b.category } : {}),
      },
      _sum: { amount: true },
    });
    const spent = Number(spentAgg._sum.amount ?? 0);
    const limit = Number(b.amount);
    if (limit > 0 && spent >= limit * 0.9) {
      const pct = Math.round((spent / limit) * 100);
      const label = b.project?.name ?? b.category ?? "Ngân sách chung";
      toCreate.push({
        type: "BUDGET_ALERT",
        title: `Cảnh báo ngân sách (${pct}%): ${label}`,
        link: `/finance`,
        dedupeKey: `budget:${b.id}:${pct >= 100 ? "100" : "90"}:${dayStr.slice(0, 7)}`,
      });
    }
  }

  if (toCreate.length) {
    await db.notification.createMany({ data: toCreate, skipDuplicates: true });
  }

  return contentAlerts;
}

export async function markNotificationRead(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  await db.notification.update({ where: { id }, data: { readAt: new Date() } });
  refresh();
}

export async function markNotificationReadById(id: string) {
  await requireOwner();
  await db.notification.update({ where: { id }, data: { readAt: new Date() } });
  refresh();
}

export async function markAllNotificationsRead() {
  await requireOwner();
  await db.notification.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
  refresh();
}

export async function clearReadNotifications() {
  await requireOwner();
  await db.notification.deleteMany({ where: { readAt: { not: null } } });
  refresh();
}
