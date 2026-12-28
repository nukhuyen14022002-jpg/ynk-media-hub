import Link from "next/link";
import MoodThemePicker from "@/components/MoodThemePicker";
import { Sidebar } from "@/components/sidebar";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { logout } from "@/modules/auth";

export const dynamic = "force-dynamic";

export default async function HubLayout({ children }: { children: React.ReactNode }) {
  const [owner, unreadCount] = await Promise.all([
    requireOwner(),
    db.notification.count({ where: { readAt: null } }),
  ]);

  return (
    <div className="md:flex">
      <Sidebar unreadCount={unreadCount} />
      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center gap-2 border-b border-line bg-panel px-4 py-3">
          <form action="/search" className="min-w-40 flex-1">
            <input name="q" className="input max-w-md" placeholder="Tìm kênh, dự án, nội dung, công việc, tài liệu…" aria-label="Tìm kiếm" />
          </form>
          <Link href="/notifications" className="btn-ghost relative" aria-label="Thông báo">
            🔔
            {unreadCount > 0 && (
              <span className="ml-1 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
          <span className="hidden text-sm text-muted sm:inline">{owner.name}</span>
          <MoodThemePicker />
          <form action={logout}><button className="btn-ghost">Đăng xuất</button></form>
        </header>
        <main className="space-y-4 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
