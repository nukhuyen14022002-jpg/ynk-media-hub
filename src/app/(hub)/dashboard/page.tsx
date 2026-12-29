import Link from "next/link";
import { Chart, DualChart } from "@/components/charts";
import { Badge, Card, Empty, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { channelSelectOptions } from "@/lib/channel-label";
import { addDays, isOverdue, iso, today, vn, vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { CONTENT_STAGE, PLATFORM, PUBLISH_STATUS, TASK_STATUS, statusTone } from "@/lib/labels";
import { syncSmartNotifications } from "@/modules/notifications";

const PERIOD: Record<string, string> = { "7": "7 ngày qua", "30": "30 ngày qua", "90": "90 ngày qua", "365": "365 ngày qua", all: "Toàn thời gian" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  await syncSmartNotifications();

  const q = await searchParams;
  const period = q.period && q.period in PERIOD ? q.period : "30";
  const channelId = q.channel || undefined;
  const since = period === "all" ? undefined : addDays(today(), 1 - Number(period));
  const now = new Date();

  const [channels, projects, contents, tasks, transactions, upcomingSchedules, unreadNotifications] = await Promise.all([
    db.channel.findMany({ orderBy: { name: "asc" } }),
    db.project.count({ where: channelId ? { channels: { some: { channelId } } } : {} }),
    db.content.findMany({ where: { channelId }, select: { stage: true } }),
    db.task.findMany({ where: { channelId }, orderBy: [{ deadline: "asc" }] }),
    db.financialTransaction.findMany({
      where: { channelId, occurredOn: since ? { gte: since, lte: today() } : undefined },
      select: { type: true, amount: true, occurredOn: true },
    }),
    db.publishingSchedule.findMany({
      where: {
        status: { in: ["DRAFT", "AWAITING_CONFIRMATION", "UPLOADING", "PROCESSING"] },
        scheduledAt: { gte: now },
        ...(channelId ? { content: { channelId } } : {}),
      },
      include: { content: { select: { id: true, code: true, title: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 6,
    }),
    db.notification.findMany({ where: { readAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const income = transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
  const inProduction = contents.filter((c) => ["RESEARCH", "SCRIPT", "PRODUCTION", "EDITING", "REVIEW"].includes(c.stage)).length;
  const waiting = contents.filter((c) => ["COMPLETED", "SCHEDULED"].includes(c.stage)).length;
  const done = tasks.filter((t) => t.status === "DONE" && (!since || (t.completedAt && t.completedAt >= since)));
  const open = tasks.filter((t) => t.status !== "DONE" && t.status !== "PAUSED");
  const overdue = open.filter(isOverdue);
  const dueNow = open.filter((t) => (t.deadline && t.deadline <= today()) || (t.startDate && t.startDate <= today()));
  const shown = channelId ? channels.filter((c) => c.id === channelId) : channels;

  // Monthly cashflow
  const monthMap = new Map<string, { a: number; b: number }>();
  for (const t of transactions) {
    const ym = iso(t.occurredOn).slice(0, 7);
    const cur = monthMap.get(ym) ?? { a: 0, b: 0 };
    if (t.type === "INCOME") cur.a += Number(t.amount);
    else cur.b += Number(t.amount);
    monthMap.set(ym, cur);
  }
  const cashflow = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, v]) => ({ name, ...v }));

  const stats: [string, string | number, string?][] = [
    ["Kênh đang hoạt động", shown.filter((c) => c.status === "ACTIVE").length, "/channels"],
    ["Dự án", projects, "/projects"],
    ["Nội dung đang sản xuất", inProduction, "/contents"],
    ["Video chờ xuất bản", waiting, "/calendar"],
    ["Việc cần thực hiện", open.length, "/tasks"],
    ["Đang thực hiện", tasks.filter((t) => t.status === "IN_PROGRESS").length, "/tasks"],
    ["Đã hoàn thành (trong kỳ)", done.length, "/tasks"],
    ["Quá hạn", overdue.length, "/tasks?view=overdue"],
    ["Doanh thu", vnd(income), "/finance"],
    ["Chi phí", vnd(expense), "/finance"],
    ["Lợi nhuận", vnd(income - expense), "/finance"],
    ["Tổng nội dung", contents.length, "/contents"],
  ];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Tổng quan điều hành</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/contents" className="btn">+ Nội dung mới</Link>
          <Link href="/tasks" className="btn-ghost">+ Công việc</Link>
          <Link href="/ai" className="btn-ghost">✨ Hỏi AI Trợ lý</Link>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3">
        <Select label="Thời gian" name="period" defaultValue={period} options={PERIOD} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={channelSelectOptions(channels, "Tất cả kênh")} />
        <button className="btn-ghost">Lọc</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href ?? "/dashboard"}>
            <Card className="h-full transition hover:border-[#D4AF37]">
              <p className="text-sm text-muted">{label}</p>
              <p className={`mt-1 text-2xl font-bold ${label === "Quá hạn" && overdue.length ? "text-red-500" : ""}`}>{value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Công việc theo trạng thái">
          <Chart label="Công việc" data={Object.entries(TASK_STATUS).map(([s, name]) => ({ name, value: tasks.filter((t) => t.status === s).length }))} />
        </Card>
        <Card title="Người theo dõi theo kênh">
          {shown.length ? <Chart label="Người theo dõi" data={shown.map((c) => ({ name: c.name, value: c.followers }))} /> : <Empty>Chưa có kênh.</Empty>}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Thu nhập vs Chi phí theo tháng">
          {cashflow.length ? <DualChart data={cashflow} labelA="Thu nhập" labelB="Chi phí" /> : <Empty>Chưa có dữ liệu tài chính trong kỳ.</Empty>}
        </Card>
        <Card title="Tiến trình sản xuất nội dung">
          {contents.length ? (
            <Chart
              label="Nội dung"
              color="#D4AF37"
              data={Object.entries(CONTENT_STAGE).map(([st, name]) => ({ name, value: contents.filter((c) => c.stage === st).length }))}
            />
          ) : (
            <Empty>Chưa có nội dung.</Empty>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Cần làm hôm nay" action={<Link href="/tasks?view=today" className="text-xs text-muted hover:underline">Xem tất cả →</Link>}>
          {dueNow.length ? (
            <ul className="divide-y divide-line">
              {dueNow.slice(0, 8).map((t) => (
                <li key={t.id} className="flex justify-between gap-3 py-2 text-sm">
                  <Link href={`/tasks/${t.id}`} className="truncate hover:underline">{t.title}</Link>
                  <span className={`shrink-0 text-xs ${isOverdue(t) ? "font-semibold text-red-500" : "text-muted"}`}>
                    {isOverdue(t) ? "Quá hạn " : "Hạn "}{vn(t.deadline)}
                  </span>
                </li>
              ))}
            </ul>
          ) : <Empty>Không có việc đến hạn hôm nay.</Empty>}
        </Card>

        <Card title="Sắp xuất bản" action={<Link href="/calendar" className="text-xs text-muted hover:underline">Mở lịch →</Link>}>
          {upcomingSchedules.length ? (
            <ul className="divide-y divide-line text-sm">
              {upcomingSchedules.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <Link href={`/contents/${s.content.id}`} className="block truncate font-medium hover:underline">{s.content.title}</Link>
                    <p className="text-xs text-muted">{PLATFORM[s.platform]} · {vnDateTime(s.scheduledAt)}</p>
                  </div>
                  <Badge tone={statusTone(s.status)}>{PUBLISH_STATUS[s.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa có lịch xuất bản sắp tới.</Empty>}
        </Card>

        <Card title="Thông báo chưa đọc" action={<Link href="/notifications" className="text-xs text-muted hover:underline">Tất cả →</Link>}>
          {unreadNotifications.length ? (
            <ul className="divide-y divide-line text-sm">
              {unreadNotifications.map((n) => (
                <li key={n.id} className="py-2">
                  <Link href={n.link ?? "/notifications"} className="block hover:underline">{n.title}</Link>
                  <span className="text-xs text-muted">{vnDateTime(n.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty>Không có thông báo mới.</Empty>}
        </Card>
      </div>
    </>
  );
}
