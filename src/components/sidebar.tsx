"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Bell,
  Bot,
  Calendar,
  CheckSquare,
  Cpu,
  Film,
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  Link2,
  Settings,
  Sparkles,
  Tv,
  Wallet,
  Workflow,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const MENU: { label: string; href: string; icon: LucideIcon }[] = [
  { label: "Tổng quan", href: "/dashboard", icon: LayoutDashboard },
  { label: "Quản lý kênh", href: "/channels", icon: Tv },
  { label: "Quản lý dự án", href: "/projects", icon: FolderKanban },
  { label: "Quản lý nội dung", href: "/contents", icon: Film },
  { label: "Character Bible", href: "/characters", icon: Sparkles },
  { label: "Quy trình sản xuất", href: "/workflows", icon: Workflow },
  { label: "Quản lý công việc", href: "/tasks", icon: CheckSquare },
  { label: "Lịch sản xuất, xuất bản", href: "/calendar", icon: Calendar },
  { label: "Kết nối nền tảng", href: "/integrations", icon: Link2 },
  { label: "Tài chính", href: "/finance", icon: Wallet },
  { label: "Credit AI", href: "/ai-credits", icon: Cpu },
  { label: "Kho Công cụ AI", href: "/ai-tools", icon: Wrench },
  { label: "Kho dữ liệu", href: "/vault", icon: HardDrive },
  { label: "AI trợ lý", href: "/ai", icon: Bot },
  { label: "Báo cáo", href: "/reports", icon: BarChart3 },
  { label: "Thông báo", href: "/notifications", icon: Bell },
  { label: "Cài đặt", href: "/settings", icon: Settings },
];

export function Sidebar({ unreadCount = 0 }: { unreadCount?: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <aside
      className="border-b md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:overflow-y-auto md:border-b-0 md:border-r transition-colors duration-300"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        borderColor: "var(--border-color)",
        color: "var(--text-main)",
      }}
    >
      <div className="flex items-center justify-between p-4">
        <Link href="/dashboard" className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/mark.png" alt="" className="size-11 object-contain" />
          <div>
            <span className="block font-bold tracking-wide">YNK MEDIA HUB</span>
            <span className="block text-[10px] font-semibold" style={{ color: "var(--accent-primary)" }}>
              Media Operations Suite
            </span>
          </div>
        </Link>
        <button
          className="rounded border px-3 py-1 text-sm md:hidden"
          style={{ borderColor: "var(--border-color)" }}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          Menu
        </button>
      </div>
      <nav className={`${open ? "block" : "hidden"} space-y-1 px-2 pb-4 md:block`}>
        {MENU.map(({ label, href, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between rounded-lg px-3 py-2 text-sm transition hover:opacity-90"
              style={
                active
                  ? {
                      backgroundColor: "var(--accent-primary)",
                      color: "var(--accent-text)",
                      fontWeight: 600,
                    }
                  : {
                      color: "var(--text-main)",
                    }
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="size-4 shrink-0" />
                <span>{label}</span>
              </span>
              {href === "/notifications" && unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
