import { NextResponse } from "next/server";
import { apiUnauthorized, authenticateApiRequest } from "@/lib/api-auth";
import { iso } from "@/lib/dates";
import { db } from "@/lib/db";

function csvCell(v: unknown) {
  const s = String(v ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

function toCsv(headers: string[], rows: unknown[][]) {
  return "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
}

export async function GET(req: Request) {
  const owner = await authenticateApiRequest(req);
  if (!owner) return apiUnauthorized();

  const type = new URL(req.url).searchParams.get("type") ?? "tasks";
  let csv = "";
  let filename = `ynk-${type}.csv`;

  if (type === "channels") {
    const rows = await db.channel.findMany({ orderBy: { name: "asc" } });
    csv = toCsv(
      ["ID", "Tên kênh", "Nền tảng", "Trạng thái", "Người theo dõi", "Lượt xem", "Chủ đề", "URL"],
      rows.map((c) => [c.id, c.name, c.platform, c.status, c.followers, c.views.toString(), c.topic, c.url]),
    );
  } else if (type === "contents") {
    const rows = await db.content.findMany({ include: { channel: true, project: true }, orderBy: { createdAt: "desc" } });
    csv = toCsv(
      ["Mã", "Tiêu đề", "Kênh", "Dự án", "Định dạng", "Giai đoạn", "Ngày dự kiến đăng", "Chi phí SX (VND)", "Hashtags"],
      rows.map((c) => [c.code, c.title, c.channel?.name, c.project?.name, c.variant, c.stage, iso(c.plannedPublishOn), c.productionCost.toString(), c.hashtags.join(" ")]),
    );
  } else if (type === "finance") {
    const rows = await db.financialTransaction.findMany({ include: { channel: true, project: true }, orderBy: { occurredOn: "desc" } });
    csv = toCsv(
      ["Ngày", "Loại", "Danh mục", "Số tiền (VND)", "Kênh", "Dự án", "Ghi chú"],
      rows.map((t) => [iso(t.occurredOn), t.type, t.category, t.amount.toString(), t.channel?.name, t.project?.name, t.note]),
    );
  } else {
    filename = "ynk-tasks.csv";
    const rows = await db.task.findMany({ include: { channel: true, project: true }, orderBy: { deadline: "asc" } });
    csv = toCsv(
      ["Tên công việc", "Nhóm", "Ưu tiên", "Trạng thái", "Tiến độ %", "Ngày bắt đầu", "Deadline", "Lặp lại", "Kênh", "Dự án"],
      rows.map((t) => [t.title, t.group, t.priority, t.status, t.progress, iso(t.startDate), iso(t.deadline), t.recurrence, t.channel?.name, t.project?.name]),
    );
  }

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
