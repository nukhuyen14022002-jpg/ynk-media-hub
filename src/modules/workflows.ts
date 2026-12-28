"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parse, required, type State } from "@/lib/forms";

const refresh = () => revalidatePath("/", "layout");

export async function saveWorkflow(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(
    z.object({
      name: required("Tên quy trình"),
      contentType: required("Loại nội dung", 100),
    }),
    form,
  );
  if (!data) return { error };
  if (id) {
    await db.productionWorkflow.update({ where: { id }, data });
    await audit(owner.id, "UPDATE", "workflow", id);
  } else {
    const wf = await db.productionWorkflow.create({ data });
    await audit(owner.id, "CREATE", "workflow", wf.id);
  }
  refresh();
  return { ok: id ? "Đã lưu quy trình" : `Đã tạo quy trình "${data.name}"` };
}

export async function deleteWorkflow(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.productionWorkflow.delete({ where: { id } });
  await audit(owner.id, "DELETE", "workflow", id);
  refresh();
  redirect("/workflows");
}

export async function saveWorkflowStep(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(
    z.object({
      workflowId: z.string().min(1),
      name: required("Tên bước"),
      defaultDays: z.coerce.number().int().min(0).max(365).default(1),
      checklistText: z.string().default(""),
    }),
    form,
  );
  if (!data) return { error };
  const checklist = data.checklistText
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);

  if (id) {
    await db.workflowStep.update({
      where: { id },
      data: { name: data.name, defaultDays: data.defaultDays, checklist },
    });
    await audit(owner.id, "UPDATE_STEP", "workflow", data.workflowId);
  } else {
    const last = await db.workflowStep.findFirst({
      where: { workflowId: data.workflowId },
      orderBy: { position: "desc" },
    });
    await db.workflowStep.create({
      data: {
        workflowId: data.workflowId,
        position: (last?.position ?? 0) + 1,
        name: data.name,
        defaultDays: data.defaultDays,
        checklist,
      },
    });
    await audit(owner.id, "ADD_STEP", "workflow", data.workflowId);
  }
  refresh();
  return { ok: id ? "Đã cập nhật bước" : "Đã thêm bước vào quy trình" };
}

export async function workflowStepAction(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const op = String(form.get("op"));
  const step = await db.workflowStep.findUniqueOrThrow({ where: { id } });

  if (op === "delete") {
    await db.workflowStep.delete({ where: { id } });
    refresh();
    return;
  }

  const all = await db.workflowStep.findMany({
    where: { workflowId: step.workflowId },
    orderBy: { position: "asc" },
  });
  const idx = all.findIndex((s) => s.id === id);
  const swapIdx = op === "up" ? idx - 1 : op === "down" ? idx + 1 : -1;
  if (swapIdx < 0 || swapIdx >= all.length) return;

  const target = all[swapIdx];
  await db.$transaction([
    db.workflowStep.update({ where: { id: step.id }, data: { position: -1000 } }),
    db.workflowStep.update({ where: { id: target.id }, data: { position: step.position } }),
    db.workflowStep.update({ where: { id: step.id }, data: { position: target.position } }),
  ]);
  refresh();
}

export async function seedDefaultWorkflows() {
  const owner = await requireOwner();
  const templates = [
    {
      name: "Sản xuất Video YouTube Dài",
      contentType: "YouTube Full",
      steps: [
        { position: 1, name: "Nghiên cứu chủ đề & từ khóa", defaultDays: 1, checklist: ["Phân tích đối thủ & từ khóa SEO", "Chốt góc tiếp cận & tiêu đề dự kiến", "Lập dàn ý nội dung chính"] },
        { position: 2, name: "Viết kịch bản chi tiết", defaultDays: 2, checklist: ["Viết Hook 30 giây đầu", "Hoàn thiện nội dung thân bài & CTA", "Đọc nháp & canh thời lượng"] },
        { position: 3, name: "Quay phim / Thu âm", defaultDays: 1, checklist: ["Kiểm tra ánh sáng & micro", "Quay A-roll & B-roll", "Sao lưu file thô vào kho dữ liệu"] },
        { position: 4, name: "Dựng phim & Thiết kế Thumbnail", defaultDays: 2, checklist: ["Cắt ghép thô & nhịp dựng", "Chèn B-roll, đồ họa, phụ đề, nhạc nền", "Thiết kế 2 phương án Thumbnail A/B"] },
        { position: 5, name: "Duyệt & Xuất bản tối ưu SEO", defaultDays: 1, checklist: ["Kiểm tra âm lượng & lỗi chính tả", "Viết mô tả, thẻ tag, màn hình kết thúc", "Lên lịch đăng & kiểm tra sau 24h"] },
      ],
    },
    {
      name: "Sản xuất Video Ngắn (TikTok / Shorts / Reels)",
      contentType: "Short-form Video",
      steps: [
        { position: 1, name: "Lên ý tưởng & Hook 3 giây", defaultDays: 0, checklist: ["Chọn trend hoặc chủ đề cốt lõi", "Viết kịch bản ngắn < 150 chữ"] },
        { position: 2, name: "Quay nhanh & Dựng dọc 9:16", defaultDays: 1, checklist: ["Quay khung dọc sắc nét", "Thêm phụ đề động & hiệu ứng âm thanh"] },
        { position: 3, name: "Đăng đa nền tảng & theo dõi", defaultDays: 0, checklist: ["Chuẩn bị caption & 5 hashtag", "Lên lịch đăng khung giờ vàng"] },
      ],
    },
    {
      name: "Chuỗi Podcast / Talkshow",
      contentType: "Podcast",
      steps: [
        { position: 1, name: "Chuẩn bị khách mời & câu hỏi", defaultDays: 2, checklist: ["Xác nhận lịch khách mời", "Gửi bộ câu hỏi trước 48h"] },
        { position: 2, name: "Ghi hình & Thu âm đa kênh", defaultDays: 1, checklist: ["Test âm thanh từng mic", "Ghi hình đa góc máy"] },
        { position: 3, name: "Hậu kỳ & Cắt 5 clip ngắn highlight", defaultDays: 2, checklist: ["Xử lý tiếng ồn & master audio", "Xuất bản tập đầy đủ + 5 clip highlight"] },
      ],
    },
  ];

  for (const tpl of templates) {
    const exists = await db.productionWorkflow.findFirst({ where: { name: tpl.name } });
    if (exists) continue;
    await db.productionWorkflow.create({
      data: {
        name: tpl.name,
        contentType: tpl.contentType,
        steps: { create: tpl.steps },
      },
    });
  }
  await audit(owner.id, "SEED", "workflow");
  refresh();
}
