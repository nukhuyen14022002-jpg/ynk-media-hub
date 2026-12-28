"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { generateApiToken, hashToken } from "@/lib/crypto";
import { addDays, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { optional, parse, required, type State } from "@/lib/forms";
import { seedDefaultWorkflows } from "./workflows";

export async function saveCompany(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({ name: required("Tên công ty"), slogan: required("Slogan"), taxCode: optional(20), address: optional(300) }),
    form,
  );
  if (!data) return { error };
  await db.companySetting.upsert({ where: { id: "company" }, create: { id: "company", ...data }, update: data });
  await audit(owner.id, "UPDATE", "company_settings", "company");
  revalidatePath("/settings");
  return { ok: "Đã lưu thông tin công ty" };
}

export async function generatePersonalApiToken(): Promise<State> {
  const owner = await requireOwner();
  const token = generateApiToken();
  await db.systemSetting.upsert({
    where: { key: "api_token_hash" },
    create: { key: "api_token_hash", value: hashToken(token) },
    update: { value: hashToken(token) },
  });
  await audit(owner.id, "GENERATE_API_TOKEN", "system_settings", "api_token_hash");
  revalidatePath("/settings");
  return { ok: `API Token mới (lưu lại ngay, chỉ hiện 1 lần): ${token}` };
}

export async function revokePersonalApiToken() {
  const owner = await requireOwner();
  await db.systemSetting.deleteMany({ where: { key: "api_token_hash" } });
  await audit(owner.id, "REVOKE_API_TOKEN", "system_settings", "api_token_hash");
  revalidatePath("/settings");
}

export async function seedDemoWorkspace(): Promise<State> {
  const owner = await requireOwner();
  const existing = await db.channel.count();
  if (existing > 0) return { error: "Hệ thống đã có dữ liệu kênh. Chức năng nạp dữ liệu mẫu chỉ chạy khi hệ thống còn trống." };

  const now = today();
  const yt = await db.channel.create({
    data: {
      name: "YNK Official YouTube",
      platform: "YOUTUBE",
      url: "https://youtube.com/@ynkmediahub",
      topic: "Kiến thức sáng tạo nội dung & Công nghệ AI",
      goal: "Đạt 100.000 người đăng ký trong năm 2026",
      followers: 42500,
      views: BigInt(1850000),
      metrics: {
        create: [
          { date: addDays(now, -21), followers: 38200, views: BigInt(1520000) },
          { date: addDays(now, -14), followers: 39800, views: BigInt(1640000) },
          { date: addDays(now, -7), followers: 41100, views: BigInt(1745000) },
          { date: now, followers: 42500, views: BigInt(1850000) },
        ],
      },
    },
  });

  const tt = await db.channel.create({
    data: {
      name: "YNK Shorts & TikTok",
      platform: "TIKTOK",
      url: "https://tiktok.com/@ynkmediahub",
      topic: "Mẹo quay dựng & AI thực chiến 60 giây",
      goal: "1 video viral > 500k lượt xem mỗi tuần",
      followers: 86400,
      views: BigInt(5420000),
      metrics: {
        create: [
          { date: addDays(now, -14), followers: 79000, views: BigInt(4800000) },
          { date: addDays(now, -7), followers: 82500, views: BigInt(5120000) },
          { date: now, followers: 86400, views: BigInt(5420000) },
        ],
      },
    },
  });

  const project = await db.project.create({
    data: {
      name: "Chiến dịch Series AI Media 2026",
      goal: "Sản xuất 12 tập chuyên sâu về tự động hóa sản xuất nội dung",
      budgetAmount: "45000000",
      startDate: addDays(now, -10),
      deadline: addDays(now, 45),
      priority: "HIGH",
      status: "ACTIVE",
      channels: { create: [{ channelId: yt.id }, { channelId: tt.id }] },
    },
  });

  const content = await db.content.create({
    data: {
      code: "YNK-202612-001",
      title: "Tập 1: Hệ thống hóa quy trình sản xuất YouTube bằng YNK Media Hub",
      channelId: yt.id,
      projectId: project.id,
      variant: "YOUTUBE_FULL",
      genre: "Hướng dẫn thực chiến",
      topic: "Quản trị kênh Media",
      keywords: ["youtube", "quan tri kenh", "ynk media hub", "ai"],
      hashtags: ["#YNKMediaHub", "#YouTubeVN", "#SangTaoNoiDung"],
      stage: "EDITING",
      producedOn: addDays(now, -2),
      plannedPublishOn: addDays(now, 3),
      productionCost: "3500000",
      scripts: {
        create: {
          version: 1,
          body: "[00:00 - Hook] Bạn đang quản lý nhiều kênh YouTube và TikTok nhưng lúc nào cũng trễ lịch đăng?\n[00:30 - Nội dung chính] Giới thiệu 4 bước chuẩn hóa từ ý tưởng -> kịch bản -> sản xuất -> xuất bản trên YNK Media Hub.\n[CTA] Để lại bình luận nếu bạn muốn nhận bộ quy trình mẫu!",
        },
      },
      schedules: {
        create: {
          platform: "YOUTUBE",
          scheduledAt: addDays(now, 3),
          status: "AWAITING_CONFIRMATION",
        },
      },
    },
  });

  await db.task.createMany({
    data: [
      {
        title: `Hoàn thiện dựng phim & Thumbnail cho ${content.code}`,
        group: "EDITING",
        channelId: yt.id,
        projectId: project.id,
        priority: "HIGH",
        status: "IN_PROGRESS",
        deadline: addDays(now, 1),
        progress: 60,
      },
      {
        title: "Cắt 3 clip dọc TikTok highlight từ Tập 1",
        group: "VIDEO",
        channelId: tt.id,
        projectId: project.id,
        priority: "MEDIUM",
        status: "TODO",
        deadline: addDays(now, 2),
      },
      {
        title: "Đối soát doanh thu AdSense & Booking tháng này",
        group: "FINANCE",
        channelId: yt.id,
        priority: "MEDIUM",
        status: "TODO",
        deadline: addDays(now, 5),
        recurrence: "MONTHLY",
      },
    ],
  });

  await db.financialTransaction.createMany({
    data: [
      { type: "INCOME", category: "AdSense / Doanh thu nền tảng", amount: "28500000", occurredOn: addDays(now, -5), channelId: yt.id, projectId: project.id, note: "Thanh toán YouTube tháng trước" },
      { type: "INCOME", category: "Tài trợ / Booking nhãn hàng", amount: "35000000", occurredOn: addDays(now, -2), channelId: tt.id, projectId: project.id, note: "Tài trợ tích hợp 30s" },
      { type: "EXPENSE", category: "Thiết bị & Phụ kiện", amount: "12000000", occurredOn: addDays(now, -8), projectId: project.id, note: "Nâng cấp đèn studio & micro" },
      { type: "EXPENSE", category: "Phần mềm & Công cụ AI", amount: "2400000", occurredOn: addDays(now, -3), channelId: yt.id, note: "Gói dựng phim & AI hàng tháng" },
    ],
  });

  await db.budget.create({
    data: {
      projectId: project.id,
      periodStart: addDays(now, -10),
      periodEnd: addDays(now, 45),
      amount: "45000000",
    },
  });

  await seedDefaultWorkflows();
  await audit(owner.id, "SEED_DEMO", "system");
  revalidatePath("/", "layout");
  return { ok: "Đã nạp dữ liệu mẫu hoàn chỉnh (2 kênh, 1 dự án, 1 nội dung, 3 quy trình, 3 công việc, 4 giao dịch tài chính)!" };
}
