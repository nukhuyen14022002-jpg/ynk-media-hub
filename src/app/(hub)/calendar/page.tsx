import Link from "next/link";
import { ActionForm, ConfirmButton } from "@/components/form";
import { Badge, Card, Empty, Field, Select } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { iso, monthBounds, todayISO, vn, vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { CONTENT_STAGE, PLATFORM, PUBLISH_STATUS, statusTone } from "@/lib/labels";
import { deleteSchedule, savePlatformPost, saveSchedule, updateScheduleStatus } from "@/modules/calendar";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireOwner();
  const q = await searchParams;
  const mb = monthBounds(q.month);
  const platform = q.platform && q.platform in PLATFORM ? (q.platform as keyof typeof PLATFORM) : undefined;
  const monthStartTime = new Date(Date.UTC(mb.year, mb.month - 1, 1, 0, 0, 0));
  const monthEndTime = new Date(Date.UTC(mb.year, mb.month, 0, 23, 59, 59));

  const [contents, schedules, plannedContents, monthTasks] = await Promise.all([
    db.content.findMany({ select: { id: true, code: true, title: true, stage: true }, orderBy: { updatedAt: "desc" }, take: 100 }),
    db.publishingSchedule.findMany({
      where: {
        ...(platform ? { platform } : {}),
        scheduledAt: { gte: monthStartTime, lte: monthEndTime },
      },
      include: { content: { select: { id: true, code: true, title: true } }, post: true },
      orderBy: { scheduledAt: "asc" },
    }),
    db.content.findMany({
      where: { plannedPublishOn: { gte: mb.start, lte: mb.end } },
      select: { id: true, code: true, title: true, stage: true, plannedPublishOn: true },
    }),
    db.task.findMany({
      where: { deadline: { gte: mb.start, lte: mb.end }, status: { not: "PAUSED" } },
      select: { id: true, title: true, status: true, deadline: true },
    }),
  ]);

  const upcomingQueue = await db.publishingSchedule.findMany({
    where: platform ? { platform } : {},
    include: { content: { select: { id: true, code: true, title: true } }, post: true },
    orderBy: { scheduledAt: "desc" },
    take: 30,
  });

  // Build calendar cells (Mon=0..Sun=6)
  const firstDow = (mb.start.getUTCDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: mb.daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const todayStr = todayISO();
  const eventsByDay = new Map<string, { label: string; href: string; tone: "gold" | "info" | "success" | "warn" }[]>();
  const pushEv = (day: string, ev: { label: string; href: string; tone: "gold" | "info" | "success" | "warn" }) => {
    const arr = eventsByDay.get(day) ?? [];
    arr.push(ev);
    eventsByDay.set(day, arr);
  };

  for (const s of schedules) {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(s.scheduledAt);
    pushEv(day, {
      label: `📤 ${PLATFORM[s.platform]}: ${s.content.title}`,
      href: `/contents/${s.content.id}`,
      tone: s.status === "PUBLISHED" ? "success" : "gold",
    });
  }
  for (const c of plannedContents) {
    if (!c.plannedPublishOn) continue;
    pushEv(iso(c.plannedPublishOn), {
      label: `🎬 ${c.code}: ${c.title}`,
      href: `/contents/${c.id}`,
      tone: "info",
    });
  }
  for (const t of monthTasks) {
    if (!t.deadline) continue;
    pushEv(iso(t.deadline), {
      label: `✅ ${t.title}`,
      href: `/tasks/${t.id}`,
      tone: t.status === "DONE" ? "success" : "warn",
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Lịch sản xuất & Xuất bản</h1>
          <p className="text-sm text-muted">Theo dõi lịch đăng video, ngày dự kiến xuất bản và hạn công việc trong tháng.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/calendar?month=${mb.prevYm}${platform ? `&platform=${platform}` : ""}`} className="btn-ghost">← Tháng trước</Link>
          <span className="rounded-lg border border-line px-3 py-2 text-sm font-semibold">
            Tháng {mb.month}/{mb.year}
          </span>
          <Link href={`/calendar?month=${mb.nextYm}${platform ? `&platform=${platform}` : ""}`} className="btn-ghost">Tháng sau →</Link>
        </div>
      </div>

      <details className="card">
        <summary className="cursor-pointer font-semibold">+ Lên lịch xuất bản mới</summary>
        <div className="mt-4">
          <ActionForm action={saveSchedule} submit="Lưu lịch xuất bản">
            <Select
              label="Nội dung"
              name="contentId"
              wide
              options={{
                "": "-- Chọn nội dung --",
                ...Object.fromEntries(contents.map((c) => [c.id, `${c.code} – ${c.title} (${CONTENT_STAGE[c.stage]})`])),
              }}
            />
            <Select label="Nền tảng" name="platform" options={PLATFORM} defaultValue="YOUTUBE" />
            <Field label="Thời gian xuất bản (giờ VN)" name="scheduledAt" type="datetime-local" required />
            <Select label="Trạng thái" name="status" options={PUBLISH_STATUS} defaultValue="AWAITING_CONFIRMATION" />
          </ActionForm>
        </div>
      </details>

      <form className="flex flex-wrap items-end gap-3">
        <input type="hidden" name="month" value={mb.ym} />
        <Select label="Lọc nền tảng" name="platform" defaultValue={platform ?? ""} options={{ "": "Tất cả nền tảng", ...PLATFORM }} />
        <button className="btn-ghost">Lọc</button>
      </form>

      {/* Monthly calendar grid */}
      <Card>
        <div className="overflow-x-auto">
          <div className="grid min-w-[700px] grid-cols-7 gap-1.5">
            {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
              <div key={d} className="py-1 text-center text-xs font-semibold text-muted">{d}</div>
            ))}
            {cells.map((day, i) => {
              if (!day) return <div key={i} className="min-h-24 rounded-lg bg-bg/40 p-1.5" />;
              const dayStr = `${mb.ym}-${String(day).padStart(2, "0")}`;
              const evs = eventsByDay.get(dayStr) ?? [];
              const isToday = dayStr === todayStr;
              return (
                <div key={i} className={`min-h-24 rounded-lg border p-1.5 ${isToday ? "border-[#D4AF37] bg-[#D4AF37]/5" : "border-line"}`}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className={`text-xs font-semibold ${isToday ? "text-[#D4AF37]" : "text-muted"}`}>{day}</span>
                    {evs.length > 0 && <span className="text-[10px] text-muted">{evs.length}</span>}
                  </div>
                  <div className="space-y-1">
                    {evs.slice(0, 3).map((ev, j) => (
                      <Link
                        key={j}
                        href={ev.href}
                        className="block truncate rounded bg-bg px-1.5 py-0.5 text-[11px] hover:underline"
                        title={ev.label}
                      >
                        {ev.label}
                      </Link>
                    ))}
                    {evs.length > 3 && <span className="block text-[10px] text-muted">+{evs.length - 3} mục khác</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Queue & Platform Post recording */}
      <Card title={`Danh sách lịch xuất bản (${upcomingQueue.length})`}>
        {upcomingQueue.length ? (
          <div className="space-y-3">
            {upcomingQueue.map((s) => {
              const stats = (s.post?.stats ?? {}) as { views?: number; likes?: number; comments?: number };
              return (
                <div key={s.id} className="rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="gold">{PLATFORM[s.platform]}</Badge>
                        <Badge tone={statusTone(s.status)}>{PUBLISH_STATUS[s.status]}</Badge>
                        <span className="text-xs text-muted">{vnDateTime(s.scheduledAt)}</span>
                      </div>
                      <Link href={`/contents/${s.content.id}`} className="mt-1 block font-semibold hover:underline">
                        <span className="mr-2 font-mono text-xs text-muted">{s.content.code}</span>
                        {s.content.title}
                      </Link>
                      {s.post && (
                        <p className="mt-1 text-xs text-muted">
                          {s.post.url && <a href={s.post.url} target="_blank" rel="noreferrer" className="mr-2 text-blue-500 underline">Xem bài đăng ↗</a>}
                          {s.post.publishedAt && <>Đăng lúc {vn(s.post.publishedAt)} · </>}
                          Lượt xem: {(stats.views ?? 0).toLocaleString("vi-VN")} · Thích: {(stats.likes ?? 0).toLocaleString("vi-VN")} · Bình luận: {(stats.comments ?? 0).toLocaleString("vi-VN")}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={updateScheduleStatus} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={s.id} />
                        <select name="status" defaultValue={s.status} className="input !w-auto !py-1 text-xs">
                          {Object.entries(PUBLISH_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                        <button className="btn-ghost !py-1 text-xs">Cập nhật</button>
                      </form>
                      <form action={deleteSchedule}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton message="Xóa lịch xuất bản này?" className="btn-danger !py-1 text-xs">Xóa</ConfirmButton>
                      </form>
                    </div>
                  </div>

                  <details className="mt-2 border-t border-line pt-2">
                    <summary className="cursor-pointer text-xs text-muted hover:text-fg">
                      {s.post ? "Cập nhật link & số liệu bài đã đăng" : "+ Ghi nhận kết quả xuất bản (URL & số liệu)"}
                    </summary>
                    <div className="mt-2">
                      <ActionForm action={savePlatformPost} submit="Lưu kết quả đăng" className="grid gap-2 sm:grid-cols-3">
                        <input type="hidden" name="scheduleId" value={s.id} />
                        <Field label="Đường dẫn bài đăng" name="url" type="url" wide defaultValue={s.post?.url ?? ""} placeholder="https://youtube.com/watch?v=..." />
                        <Field label="ID bài trên nền tảng" name="externalId" defaultValue={s.post?.externalId ?? ""} />
                        <Field label="Lượt xem" name="views" type="number" min={0} defaultValue={stats.views ?? 0} />
                        <Field label="Lượt thích" name="likes" type="number" min={0} defaultValue={stats.likes ?? 0} />
                        <Field label="Bình luận" name="comments" type="number" min={0} defaultValue={stats.comments ?? 0} />
                        <Field label="Ghi chú lỗi (nếu đăng lỗi)" name="error" wide defaultValue={s.post?.error ?? ""} />
                      </ActionForm>
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>Chưa có lịch xuất bản nào.</Empty>
        )}
      </Card>
    </>
  );
}
