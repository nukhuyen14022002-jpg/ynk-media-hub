import Link from "next/link";
import { Badge, Card, Empty } from "@/components/ui";
import { requireOwner } from "@/lib/auth";
import { vnDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { clearReadNotifications, markAllNotificationsRead, markNotificationRead, syncSmartNotifications } from "@/modules/notifications";

const TYPE_LABEL: Record<string, [string, "danger" | "warn" | "info" | "gold"]> = {
  CONTENT_OVERDUE: ["GẤP · Quá hạn nội dung", "danger"],
  CONTENT_DUE_SOON: ["Sắp deadline nội dung", "warn"],
  CONTENT_START_DUE: ["Đến ngày bắt đầu làm", "info"],
  OVERDUE_TASK: ["Công việc quá hạn", "danger"],
  DUE_SOON: ["Sắp đến hạn", "warn"],
  UPCOMING_PUBLISH: ["Lịch xuất bản", "gold"],
  BUDGET_ALERT: ["Ngân sách", "danger"],
};

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  await requireOwner();
  await syncSmartNotifications();
  const filter = (await searchParams).filter === "unread" ? "unread" : "all";

  const items = await db.notification.findMany({
    where: filter === "unread" ? { readAt: null } : {},
    orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  const unreadCount = items.filter((n) => !n.readAt).length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Thông báo & Nhắc việc</h1>
          <p className="text-sm text-muted">
            Tự động nhắc ngày bắt đầu làm nội dung, cảnh báo deadline còn ≤ 2 ngày, nội dung/công việc quá hạn, lịch xuất bản và ngân sách.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/notifications" className={filter === "all" ? "btn" : "btn-ghost"}>Tất cả</Link>
          <Link href="/notifications?filter=unread" className={filter === "unread" ? "btn" : "btn-ghost"}>Chưa đọc ({unreadCount})</Link>
          <form action={markAllNotificationsRead}><button className="btn-ghost">Đánh dấu đã đọc hết</button></form>
          <form action={clearReadNotifications}><button className="btn-danger">Xóa đã đọc</button></form>
        </div>
      </div>

      <Card>
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((n) => {
              const [label, tone] = TYPE_LABEL[n.type] ?? [n.type, "info"];
              return (
                <li key={n.id} className={`flex flex-wrap items-center justify-between gap-3 py-3 ${n.readAt ? "opacity-65" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={tone}>{label}</Badge>
                      {!n.readAt && <span className="size-2 rounded-full bg-[#F59E0B]" title="Chưa đọc" />}
                      <span className="text-xs text-muted">{vnDateTime(n.createdAt)}</span>
                    </div>
                    {n.link ? (
                      <Link href={n.link} className="mt-1 block text-sm font-medium hover:underline">{n.title}</Link>
                    ) : (
                      <p className="mt-1 text-sm font-medium">{n.title}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {n.link && (
                      <Link href={n.link} className="btn-ghost !py-1 text-xs">Mở ngay →</Link>
                    )}
                    {!n.readAt && (
                      <form action={markNotificationRead}>
                        <input type="hidden" name="id" value={n.id} />
                        <button className="btn-ghost !py-1 text-xs">Đã đọc</button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty>Không có thông báo nào. Mọi thứ đang trong tầm kiểm soát!</Empty>
        )}
      </Card>
    </>
  );
}
