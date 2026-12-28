import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card m-6 max-w-lg space-y-3">
      <h1 className="text-lg font-semibold">404 — Không tìm thấy nội dung</h1>
      <p className="text-sm text-muted">Trang hoặc bản ghi bạn đang tìm không tồn tại hoặc đã bị xóa.</p>
      <Link href="/dashboard" className="btn">Về Tổng quan</Link>
    </div>
  );
}
