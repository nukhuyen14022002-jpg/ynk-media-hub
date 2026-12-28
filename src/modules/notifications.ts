"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { addDays, iso, today, todayISO, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { PLATFORM } from "@/lib/labels";

const refresh = () => revalidatePath("/", "layout");

/** Tự động tạo thông báo thông minh (idempotent nhờ dedupeKey). */
export async function syncSmartNotifications() {
  const dayStr = todayISO();
  const now = new Date();
  const todayDate = today();
  const tomorrowDate = addDays(todayDate, 1);
  const in48h = new Date(now.getTime() + 48 * 3600_000);

  const [overdueTasks, soonTasks, upcomingSchedules, budgets] = await Promise.all([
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
  ]);

  const toCreate: { type: string; title: string; link: string; dedupeKey: string }[] = [];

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
}

export async function markNotificationRead(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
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
