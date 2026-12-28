import { Chart, DualChart } from "@/components/charts";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field, ProgressBar, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { addDays, iso, today, todayISO, vn } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { TX_CATEGORIES_SUGGESTED, TX_TYPE } from "@/lib/labels";
import { deleteBudget, deleteTransaction, saveBudget, saveTransaction } from "@/modules/finance";

const PERIOD: Record<string, string> = { "30": "30 ngày qua", "90": "90 ngày qua", "365": "365 ngày qua", all: "Toàn thời gian" };

export default async function FinancePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const period = q.period && q.period in PERIOD ? q.period : "90";
  const channelId = q.channel || undefined;
  const projectId = q.project || undefined;
  const type = q.type === "INCOME" || q.type === "EXPENSE" ? q.type : undefined;
  const since = period === "all" ? undefined : addDays(today(), 1 - Number(period));

  const [channels, projects, transactions, budgets] = await Promise.all([
    db.channel.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.project.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.financialTransaction.findMany({
      where: {
        channelId,
        projectId,
        type,
        occurredOn: since ? { gte: since } : undefined,
      },
      include: {
        channel: { select: { name: true } },
        project: { select: { name: true } },
      },
      orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }],
    }),
    db.budget.findMany({
      include: { project: { select: { name: true } } },
      orderBy: { periodEnd: "desc" },
    }),
  ]);

  const income = transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
  const expense = transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
  const profit = income - expense;

  // Monthly cashflow grouping
  const monthMap = new Map<string, { income: number; expense: number }>();
  for (const t of transactions) {
    const ym = iso(t.occurredOn).slice(0, 7);
    const entry = monthMap.get(ym) ?? { income: 0, expense: 0 };
    if (t.type === "INCOME") entry.income += Number(t.amount);
    else entry.expense += Number(t.amount);
    monthMap.set(ym, entry);
  }
  const cashflow = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, v]) => ({ name, a: v.income, b: v.expense }));

  // Expense by category
  const catMap = new Map<string, number>();
  for (const t of transactions.filter((x) => x.type === "EXPENSE")) {
    catMap.set(t.category, (catMap.get(t.category) ?? 0) + Number(t.amount));
  }
  const topExpenseCats = Array.from(catMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, value]) => ({ name, value }));

  // Budget actual spending calculation
  const budgetRows = await Promise.all(
    budgets.map(async (b) => {
      const agg = await db.financialTransaction.aggregate({
        where: {
          type: "EXPENSE",
          occurredOn: { gte: b.periodStart, lte: b.periodEnd },
          ...(b.projectId ? { projectId: b.projectId } : {}),
          ...(b.category ? { category: b.category } : {}),
        },
        _sum: { amount: true },
      });
      const spent = Number(agg._sum.amount ?? 0);
      const limit = Number(b.amount);
      return { ...b, spent, limit, pct: limit > 0 ? Math.round((spent / limit) * 100) : 0 };
    }),
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Quản lý tài chính</h1>
          <p className="text-sm text-muted">Theo dõi dòng tiền thu chi, lợi nhuận theo kênh/dự án và hạn mức ngân sách.</p>
        </div>
        <a href="/api/export?type=finance" className="btn-ghost">⬇ Xuất CSV tài chính</a>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-sm text-muted">Tổng doanh thu</p><p className="mt-1 text-2xl font-bold text-emerald-500">{vnd(income)}</p></Card>
        <Card><p className="text-sm text-muted">Tổng chi phí</p><p className="mt-1 text-2xl font-bold text-red-500">{vnd(expense)}</p></Card>
        <Card><p className="text-sm text-muted">Lợi nhuận ròng</p><p className={`mt-1 text-2xl font-bold ${profit >= 0 ? "text-emerald-500" : "text-red-500"}`}>{vnd(profit)}</p></Card>
        <Card><p className="text-sm text-muted">Số giao dịch</p><p className="mt-1 text-2xl font-bold">{transactions.length}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <details className="card" open>
          <summary className="cursor-pointer font-semibold">+ Ghi nhận thu / chi mới</summary>
          <div className="mt-4">
            <ActionForm action={saveTransaction} submit="Lưu giao dịch">
              <Select label="Loại giao dịch" name="type" options={TX_TYPE} defaultValue="EXPENSE" />
              <Field label="Số tiền (VNĐ)" name="amount" type="number" min={1} required placeholder="500000" />
              <label className="label">
                Danh mục
                <input className="input" name="category" list="tx-cats" required placeholder="Chọn hoặc nhập danh mục" />
                <datalist id="tx-cats">
                  {TX_CATEGORIES_SUGGESTED.map((c) => <option key={c} value={c} />)}
                </datalist>
              </label>
              <Field label="Ngày phát sinh" name="occurredOn" type="date" required defaultValue={todayISO()} />
              <Select
                label="Kênh liên quan"
                name="channelId"
                options={{ "": "Không gắn kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }}
              />
              <Select
                label="Dự án liên quan"
                name="projectId"
                options={{ "": "Không gắn dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
              />
              <Field label="Ghi chú" name="note" wide placeholder="Chi tiết hóa đơn, đối tác…" />
            </ActionForm>
          </div>
        </details>

        <details className="card">
          <summary className="cursor-pointer font-semibold">+ Thiết lập hạn mức ngân sách</summary>
          <div className="mt-4">
            <ActionForm action={saveBudget} submit="Tạo ngân sách">
              <Select
                label="Dự án (tùy chọn)"
                name="projectId"
                options={{ "": "Áp dụng toàn hệ thống", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }}
              />
              <Field label="Danh mục (tùy chọn)" name="category" list="tx-cats" placeholder="VD: Thiết bị & Phụ kiện" />
              <Field label="Từ ngày" name="periodStart" type="date" required defaultValue={todayISO()} />
              <Field label="Đến ngày" name="periodEnd" type="date" required defaultValue={todayISO()} />
              <Field label="Hạn mức ngân sách (VNĐ)" name="amount" type="number" min={1} required wide />
            </ActionForm>
          </div>
        </details>
      </div>

      <form className="flex flex-wrap items-end gap-3">
        <Select label="Thời gian" name="period" defaultValue={period} options={PERIOD} />
        <Select label="Loại" name="type" defaultValue={type ?? ""} options={{ "": "Thu & Chi", ...TX_TYPE }} />
        <Select label="Kênh" name="channel" defaultValue={channelId ?? ""} options={{ "": "Tất cả kênh", ...Object.fromEntries(channels.map((c) => [c.id, c.name])) }} />
        <Select label="Dự án" name="project" defaultValue={projectId ?? ""} options={{ "": "Tất cả dự án", ...Object.fromEntries(projects.map((p) => [p.id, p.name])) }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Dòng tiền Thu vs Chi theo tháng">
          {cashflow.length ? <DualChart data={cashflow} labelA="Thu nhập" labelB="Chi phí" /> : <Empty>Chưa có dữ liệu dòng tiền.</Empty>}
        </Card>
        <Card title="Cơ cấu chi phí theo danh mục">
          {topExpenseCats.length ? <Chart data={topExpenseCats} label="Chi phí (VNĐ)" color="#EF4444" /> : <Empty>Chưa có khoản chi nào.</Empty>}
        </Card>
      </div>

      {budgetRows.length > 0 && (
        <Card title={`Theo dõi hạn mức ngân sách (${budgetRows.length})`}>
          <div className="grid gap-3 md:grid-cols-2">
            {budgetRows.map((b) => (
              <div key={b.id} className="rounded-lg border border-line p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {b.project?.name ?? "Toàn hệ thống"}{b.category ? ` · ${b.category}` : ""}
                    </p>
                    <p className="text-xs text-muted">{vn(b.periodStart)} – {vn(b.periodEnd)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={b.pct >= 100 ? "danger" : b.pct >= 80 ? "warn" : "success"}>{b.pct}%</Badge>
                    <form action={deleteBudget}>
                      <input type="hidden" name="id" value={b.id} />
                      <ConfirmButton message="Xóa ngân sách này?" className="text-xs text-red-500 hover:underline">Xóa</ConfirmButton>
                    </form>
                  </div>
                </div>
                <div className="my-2"><ProgressBar value={b.pct} danger={b.pct >= 100} /></div>
                <p className="text-xs text-muted">
                  Đã chi <strong className="text-fg">{vnd(b.spent)}</strong> / {vnd(b.limit)}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title={`Sổ giao dịch (${transactions.length})`}>
        {transactions.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  <th className="py-2 pr-3">Ngày</th>
                  <th className="py-2 pr-3">Loại</th>
                  <th className="py-2 pr-3">Danh mục</th>
                  <th className="py-2 pr-3">Kênh / Dự án</th>
                  <th className="py-2 pr-3">Ghi chú</th>
                  <th className="py-2 pr-3 text-right">Số tiền</th>
                  <th className="py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="whitespace-nowrap py-2 pr-3 text-muted">{vn(t.occurredOn)}</td>
                    <td className="py-2 pr-3">
                      <Badge tone={t.type === "INCOME" ? "success" : "danger"}>{TX_TYPE[t.type]}</Badge>
                    </td>
                    <td className="py-2 pr-3 font-medium">{t.category}</td>
                    <td className="py-2 pr-3 text-xs text-muted">
                      {[t.channel?.name, t.project?.name].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="py-2 pr-3 text-xs text-muted">{t.note ?? "—"}</td>
                    <td className={`whitespace-nowrap py-2 pr-3 text-right font-semibold ${t.type === "INCOME" ? "text-emerald-500" : "text-red-500"}`}>
                      {t.type === "INCOME" ? "+" : "-"}{vnd(t.amount)}
                    </td>
                    <td className="py-2 text-right">
                      <form action={deleteTransaction}>
                        <input type="hidden" name="id" value={t.id} />
                        <ConfirmButton message="Xóa giao dịch này?" className="text-xs text-red-500 hover:underline">Xóa</ConfirmButton>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>Chưa có giao dịch tài chính nào trong kỳ này.</Empty>
        )}
      </Card>
    </>
  );
}
