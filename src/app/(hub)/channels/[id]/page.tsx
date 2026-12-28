import Link from "next/link";
import { notFound } from "next/navigation";
import ChannelLoginSync from "@/components/ChannelLoginSync";
import { ChannelFields } from "@/components/channel-fields";
import { Chart } from "@/components/charts";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { todayISO, vn, vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { vnd } from "@/lib/forms";
import { CHANNEL_STATUS, CONTENT_STAGE, PLATFORM, PROJECT_STATUS, TASK_STATUS, statusTone } from "@/lib/labels";
import { deleteChannel, getChannelRecordsForLogin, saveChannel, saveMetric, toggleChannelPublicOnLogin } from "@/modules/channels";

export default async function ChannelPage({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const { id } = await params;
  const [c, loginRecords] = await Promise.all([
    db.channel.findUnique({
      where: { id },
      include: {
        connection: true,
        metrics: { orderBy: { date: "asc" } },
        projects: { include: { project: true } },
        contents: { orderBy: { updatedAt: "desc" }, take: 10 },
        tasks: { orderBy: [{ deadline: "asc" }], take: 10 },
        transactions: { select: { type: true, amount: true } },
        _count: { select: { tasks: true, contents: true, projects: true } },
      },
    }),
    getChannelRecordsForLogin(),
  ]);
  if (!c) notFound();
  const isPublicOnLogin = loginRecords.find((r) => r.id === c.id)?.isPublicOnLogin !== false;

  const first = c.metrics[0]?.followers;
  const last = c.metrics.at(-1)?.followers;
  const growth = c.metrics.length > 1 && first ? (((last! - first) / first) * 100).toFixed(1) + "%" : "Chưa đủ số liệu";
  const income = c.transactions.filter((t) => t.type === "INCOME").reduce((s, t) => s + Number(t.amount), 0);
  const expense = c.transactions.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);

  return (
    <>
      <ChannelLoginSync channels={loginRecords} />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href="/channels" className="text-xs text-muted hover:underline">← Tất cả kênh</Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{c.name}</h1>
            <Badge tone="gold">{PLATFORM[c.platform]}</Badge>
            <Badge tone={statusTone(c.status)}>{CHANNEL_STATUS[c.status]}</Badge>
            <Badge tone={isPublicOnLogin ? "success" : "neutral"}>
              {isPublicOnLogin ? "Hiện ở Đăng nhập" : "Ẩn ở Đăng nhập"}
            </Badge>
          </div>
          {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="text-sm text-blue-500 underline">{c.url}</a>}
        </div>
        <div className="flex flex-wrap gap-2">
          <form action={toggleChannelPublicOnLogin}>
            <input type="hidden" name="id" value={c.id} />
            <button className="btn-ghost text-xs">
              {isPublicOnLogin ? "Ẩn khỏi trang Đăng nhập" : "Hiện ở trang Đăng nhập"}
            </button>
          </form>
          <Link href="/integrations" className="btn-ghost text-xs">
            {c.connection ? `🔗 API đã kết nối (${vnDateTime(c.connection.lastSyncAt)})` : "🔗 Kết nối API nền tảng"}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {([
          ["Người theo dõi", c.followers.toLocaleString("vi-VN")],
          ["Lượt xem", c.views.toLocaleString("vi-VN")],
          ["Tăng trưởng theo dõi", growth],
          ["Nội dung / Công việc", `${c._count.contents} / ${c._count.tasks}`],
          ["Lợi nhuận kênh", vnd(income - expense)],
        ] as const).map(([l, v]) => (
          <Card key={l}><p className="text-xs text-muted">{l}</p><p className="mt-1 text-xl font-bold">{v}</p></Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Biểu đồ người theo dõi">
          {c.metrics.length ? <Chart line label="Người theo dõi" data={c.metrics.map((m) => ({ name: vn(m.date), value: m.followers }))} /> : <Empty>Chưa có số liệu.</Empty>}
        </Card>
        <Card title="Biểu đồ tổng lượt xem">
          {c.metrics.length ? <Chart line color="#3B82F6" label="Lượt xem" data={c.metrics.map((m) => ({ name: vn(m.date), value: Number(m.views) }))} /> : <Empty>Chưa có số liệu.</Empty>}
        </Card>
      </div>

      <Card title="Ghi số liệu theo ngày">
        <ActionForm action={saveMetric} submit="Ghi số liệu" className="grid gap-3 sm:grid-cols-3">
          <input type="hidden" name="channelId" value={c.id} />
          <Field label="Ngày" name="date" type="date" required defaultValue={todayISO()} />
          <Field label="Người theo dõi" name="followers" type="number" min={0} required defaultValue={c.followers} />
          <Field label="Tổng lượt xem" name="views" type="number" min={0} required defaultValue={c.views.toString()} />
        </ActionForm>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={`Dự án liên quan (${c._count.projects})`} action={<Link href={`/projects?channel=${c.id}`} className="text-xs text-muted hover:underline">Xem →</Link>}>
          {c.projects.length ? (
            <ul className="divide-y divide-line text-sm">
              {c.projects.map(({ project }) => (
                <li key={project.id} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/projects/${project.id}`} className="truncate hover:underline">{project.name}</Link>
                  <Badge tone={statusTone(project.status)}>{PROJECT_STATUS[project.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa gắn dự án.</Empty>}
        </Card>

        <Card title={`Nội dung gần đây (${c._count.contents})`} action={<Link href={`/contents?channel=${c.id}`} className="text-xs text-muted hover:underline">Xem →</Link>}>
          {c.contents.length ? (
            <ul className="divide-y divide-line text-sm">
              {c.contents.map((ct) => (
                <li key={ct.id} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/contents/${ct.id}`} className="truncate hover:underline">{ct.title}</Link>
                  <Badge tone={statusTone(ct.stage)}>{CONTENT_STAGE[ct.stage]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa có nội dung.</Empty>}
        </Card>

        <Card title={`Công việc (${c._count.tasks})`} action={<Link href={`/tasks?channel=${c.id}`} className="text-xs text-muted hover:underline">Xem →</Link>}>
          {c.tasks.length ? (
            <ul className="divide-y divide-line text-sm">
              {c.tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/tasks/${t.id}`} className="truncate hover:underline">{t.title}</Link>
                  <Badge tone={statusTone(t.status)}>{TASK_STATUS[t.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty>Chưa có công việc.</Empty>}
        </Card>
      </div>

      <Card title="Thông tin kênh">
        <ActionForm action={saveChannel} submit="Lưu thay đổi"><ChannelFields c={c} /></ActionForm>
      </Card>

      <form action={deleteChannel}>
        <input type="hidden" name="id" value={c.id} />
        <ConfirmButton message={`Xóa kênh "${c.name}" và toàn bộ số liệu của kênh? Không thể hoàn tác.`}>Xóa kênh</ConfirmButton>
      </form>
    </>
  );
}
