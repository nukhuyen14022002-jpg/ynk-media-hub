import { Chart, DualChart } from "@/components/charts";
import { PrintButton } from "@/components/print-button";
import { Badge, Card, Empty, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { addDays, isOverdue, iso, today, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { CONTENT_STAGE, PLATFORM, PROJECT_STATUS, TASK_GROUP } from "@/lib/labels";

const PERIOD: Record<string, string> = { "7": "7 ngày qua", "30": "30 ngày qua", "90": "90 ngày qua", "365": "365 ngày qua", all: "Toàn thời gian" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const period = q.period && q.period in PERIOD ? q.period : "30";
  const channelId = q.channel || undefined;
  const since = period === "all" ? undefined : addDays(today(), 1 - Number(period));

  const [channels, projects, contents, tasks, transactions, aiUsage] = await Promise.all([
    db.channel.findMany({
      where: channelId ? { id: channelId } : {},
      include: { metrics: { where: since ? { date: { gte: since } } : {}, orderBy: { date: "asc" } } },
      orderBy: { followers: "desc" },
    }),
    db.project.findMany({
      where: channelId ? { channels: { some: { channelId } } } : {},
      include: {
        transactions: true,
        tasks: { select: { status: true } },
        _count: { select: { contents: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.content.findMany({
      where: { channelId, createdAt: since ? { gte: since } : undefined },
    }),
    db.task.findMany({ where: { channelId } }),
    db.financialTransaction.findMany({
      where: { channelId, occurredOn: since ? { gte: since } : undefined },
      orderBy: { occurredOn: "asc" },
    }),
    db.aiUsageLog.aggregate({
      where: since ? { createdAt: { gte: since } } : {},
      _count: true,
      _sum: { inputTokens: true, outputTokens: true, costUsd: true },
    }),
  ]);

  const allChannels = channelId
    ? await db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })
    : channels;

  const income = transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
  const doneTasks = tasks.filter((t) => t.status === "DONE" && (!since || (t.completedAt && t.completedAt >= since))).length;
  const overdueTasks = tasks.filter(isOverdue).length;
  const completionRate = tasks.length ? Math.round((tasks.filter((t) => t.status === "DONE").length / tasks.length) * 100) : 0;

  // Content pipeline chart
  const contentChart = Object.entries(CONTENT_STAGE).map(([stage, name]) => ({
    name,
    value: contents.filter((c) => c.stage === stage).length,
  }));

  // Task breakdown by group
  const taskGroupChart = Object.entries(TASK_GROUP).map(([g, name]) => ({
    name,
    value: tasks.filter((t) => t.group === g).length,
  }));

  // Monthly cashflow
  const monthMap = new Map<string, { a: number; b: number }>();
  for (const t of transactions) {
    const ym = iso(t.occurredOn).slice(0, 7);
    const cur = monthMap.get(ym) ?? { a: 0, b: 0 };
    if (t.type === "INCOME") cur.a += Number(t.amount);
    else cur.b += Number(t.amount);
    monthMap.set(ym, cur);
  }
  const cashflow = Array.from(monthMap.entries()).map(([name, v]) => ({ name, ...v }));

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Báo cáo điều hành</h1>
          <p className="text-sm text-muted">
            Kỳ báo cáo: {PERIOD[period]} · Ngày xuất: {vn(today())}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          <a href="/api/export?type=channels" className="btn-ghost text-xs">⬇ CSV Kênh</a>
          <a href="/api/export?type=contents" className="btn-ghost text-xs">⬇ CSV Nội dung</a>
          <a href="/api/export?type=tasks" className="btn-ghost text-xs">⬇ CSV Công việc</a>
          <a href="/api/export?type=finance" className="btn-ghost text-xs">⬇ CSV Tài chính</a>
          <PrintButton />
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 no-print">
        <Select label="Kỳ báo cáo" name="period" defaultValue={period} options={PERIOD} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={{ "": "Tất cả kênh", ...Object.fromEntries(allChannels.map((c) => [c.id, c.name])) }} />
        <button className="btn-ghost">Xem báo cáo</button>
      </form>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card><p className="text-xs text-muted">Doanh thu kỳ</p><p className="mt-1 text-xl font-bold text-emerald-500">{vnd(income)}</p></Card>
        <Card><p className="text-xs text-muted">Chi phí kỳ</p><p className="mt-1 text-xl font-bold text-red-500">{vnd(expense)}</p></Card>
        <Card><p className="text-xs text-muted">Lợi nhuận ròng</p><p className="mt-1 text-xl font-bold">{vnd(income - expense)}</p></Card>
        <Card><p className="text-xs text-muted">Tỷ lệ hoàn thành việc</p><p className="mt-1 text-xl font-bold">{completionRate}% <span className="text-xs font-normal text-muted">({doneTasks} xong / {overdueTasks} trễ)</span></p></Card>
        <Card><p className="text-xs text-muted">Nội dung trong kỳ</p><p className="mt-1 text-xl font-bold">{contents.length} <span className="text-xs font-normal text-muted">({contents.filter((c) => c.stage === "PUBLISHED").length} đã đăng)</span></p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Dòng tiền theo tháng">
          {cashflow.length ? <DualChart data={cashflow} labelA="Thu nhập" labelB="Chi phí" /> : <Empty>Chưa có dữ liệu tài chính trong kỳ.</Empty>}
        </Card>
        <Card title="Phân bổ nội dung theo giai đoạn">
          {contents.length ? <Chart data={contentChart} label="Nội dung" color="#D4AF37" /> : <Empty>Chưa có nội dung trong kỳ.</Empty>}
        </Card>
      </div>

      <Card title="Hiệu suất & Tăng trưởng kênh">
        {channels.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="py-2 pr-3">Kênh</th>
                  <th className="py-2 pr-3">Nền tảng</th>
                  <th className="py-2 pr-3 text-right">Người theo dõi</th>
                  <th className="py-2 pr-3 text-right">Tăng trưởng kỳ</th>
                  <th className="py-2 text-right">Tổng lượt xem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {channels.map((c) => {
                  const first = c.metrics[0]?.followers;
                  const last = c.metrics.at(-1)?.followers;
                  const delta = c.metrics.length > 1 && first !== undefined && last !== undefined ? last - first : null;
                  return (
                    <tr key={c.id}>
                      <td className="py-2 pr-3 font-medium">{c.name}</td>
                      <td className="py-2 pr-3">{PLATFORM[c.platform]}</td>
                      <td className="py-2 pr-3 text-right">{c.followers.toLocaleString("vi-VN")}</td>
                      <td className={`py-2 pr-3 text-right ${delta && delta > 0 ? "text-emerald-500" : "text-muted"}`}>
                        {delta === null ? "—" : `${delta >= 0 ? "+" : ""}${delta.toLocaleString("vi-VN")}`}
                      </td>
                      <td className="py-2 text-right">{c.views.toLocaleString("vi-VN")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Chưa có kênh nào.</Empty>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Báo cáo dự án & Hiệu quả tài chính">
          {projects.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th className="py-2 pr-2">Dự án</th>
                    <th className="py-2 pr-2">Trạng thái</th>
                    <th className="py-2 pr-2 text-right">Thu / Chi</th>
                    <th className="py-2 text-right">Việc xong</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {projects.map((p) => {
                    const pInc = p.transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
                    const pExp = p.transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
                    const done = p.tasks.filter((t) => t.status === "DONE").length;
                    return (
                      <tr key={p.id}>
                        <td className="py-2 pr-2 font-medium">{p.name}</td>
                        <td className="py-2 pr-2"><Badge>{PROJECT_STATUS[p.status]}</Badge></td>
                        <td className="py-2 pr-2 text-right text-xs">
                          <span className="text-emerald-500">+{vnd(pInc)}</span> / <span className="text-red-500">-{vnd(pExp)}</span>
                        </td>
                        <td className="py-2 text-right text-xs">{done}/{p.tasks.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Chưa có dự án nào.</Empty>
          )}
        </Card>

        <Card title="Khối lượng công việc theo nhóm">
          <Chart data={taskGroupChart} label="Công việc" color="#3B82F6" />
        </Card>
      </div>

      <Card title="Thống kê sử dụng AI trợ lý trong kỳ">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
          <div><p className="text-xs text-muted">Lượt gọi AI</p><p className="text-lg font-bold">{aiUsage._count}</p></div>
          <div><p className="text-xs text-muted">Token đầu vào</p><p className="text-lg font-bold">{(aiUsage._sum.inputTokens ?? 0).toLocaleString("vi-VN")}</p></div>
          <div><p className="text-xs text-muted">Token đầu ra</p><p className="text-lg font-bold">{(aiUsage._sum.outputTokens ?? 0).toLocaleString("vi-VN")}</p></div>
          <div><p className="text-xs text-muted">Chi phí ước tính (USD)</p><p className="text-lg font-bold">${Number(aiUsage._sum.costUsd ?? 0).toFixed(4)}</p></div>
        </div>
      </Card>
    </>
  );
}
