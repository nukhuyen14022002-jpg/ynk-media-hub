"use client";
import Link from "next/link";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <div className="card m-6 max-w-lg space-y-3">
      <h1 className="text-lg font-semibold">Đã xảy ra lỗi hệ thống</h1>
      <p className="text-sm text-muted">Kiểm tra kết nối cơ sở dữ liệu PostgreSQL và biến môi trường `.env` rồi thử lại.</p>
      <div className="flex gap-2">
        <button className="btn" onClick={reset}>Thử lại</button>
        <Link href="/dashboard" className="btn-ghost">Về Tổng quan</Link>
      </div>
    </div>
  );
}
