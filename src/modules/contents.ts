"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { clampStep, stageToStep, stepToStage } from "@/lib/content-steps";
import { addDays, today, todayISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { csvList, date, moneyZeroable, optional, parse, required, webUrl, type State } from "@/lib/forms";
import { CONTENT_STAGE, FILE_KIND, STEP_STATUS, VARIANT_KIND, keys } from "@/lib/labels";
import { deleteStoredFile, saveUploadedFile } from "@/lib/storage";

const refresh = () => revalidatePath("/", "layout");

async function generateCode() {
  const ym = todayISO().slice(0, 7).replace("-", "");
  const prefix = `YNK-${ym}-`;
  const count = await db.content.count({ where: { code: { startsWith: prefix } } });
  for (let i = count + 1; i < count + 50; i++) {
    const code = `${prefix}${String(i).padStart(3, "0")}`;
    const exists = await db.content.findUnique({ where: { code }, select: { id: true } });
    if (!exists) return code;
  }
  return `YNK-${ym}-${Date.now().toString().slice(-4)}`;
}

const contentSchema = z.object({
  code: z.string().trim().max(40, "Mã tối đa 40 ký tự").default(""),
  title: required("Tiêu đề nội dung"),
  channelId: z.string().default("").transform((v) => v || null),
  projectId: z.string().default("").transform((v) => v || null),
  parentId: z.string().default("").transform((v) => v || null),
  variant: z.enum(keys(VARIANT_KIND)).default("ORIGINAL"),
  genre: optional(120).default(null),
  topic: optional(200).default(null),
  description: optional(5000).default(null),
  keywords: csvList().default([]),
  hashtags: csvList("#").default([]),
  stage: z.enum(keys(CONTENT_STAGE)).default("IDEA"),
  currentStep: z.coerce.number().int().min(1).max(5).optional(),
  startDate: date.default(null),
  dueDate: date.default(null),
  producedOn: date.default(null),
  plannedPublishOn: date.default(null),
  publishedUrl: webUrl.default(null),
  productionCost: moneyZeroable,
});

export async function saveContent(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(contentSchema, form);
  if (!data) return { error };

  const code = data.code || (id ? undefined : await generateCode());
  if (id && data.parentId === id) return { error: "Nội dung không thể là bản gốc của chính nó" };

  const startDate = data.startDate ?? data.producedOn;
  const dueDate = data.dueDate ?? data.plannedPublishOn;
  const currentStep = data.currentStep ? clampStep(data.currentStep) : stageToStep(data.stage);
  const stage = data.currentStep && data.stage === "IDEA" && currentStep !== 1 ? stepToStage(currentStep) : data.stage;

  try {
    if (id) {
      await db.content.update({
        where: { id },
        data: {
          ...(code ? { code } : {}),
          title: data.title,
          channelId: data.channelId,
          projectId: data.projectId,
          parentId: data.parentId,
          variant: data.variant,
          genre: data.genre,
          topic: data.topic,
          description: data.description,
          keywords: data.keywords,
          hashtags: data.hashtags,
          stage,
          currentStep: stageToStep(stage),
          startDate,
          producedOn: startDate,
          dueDate,
          plannedPublishOn: dueDate,
          publishedUrl: data.publishedUrl,
          productionCost: data.productionCost,
        },
      });
      await audit(owner.id, "UPDATE", "content", id);
    } else {
      const created = await db.content.create({
        data: {
          code: code!,
          title: data.title,
          channelId: data.channelId,
          projectId: data.projectId,
          parentId: data.parentId,
          variant: data.variant,
          genre: data.genre,
          topic: data.topic,
          description: data.description,
          keywords: data.keywords,
          hashtags: data.hashtags,
          stage,
          currentStep: stageToStep(stage),
          startDate,
          producedOn: startDate,
          dueDate,
          plannedPublishOn: dueDate,
          publishedUrl: data.publishedUrl,
          productionCost: data.productionCost,
        },
      });
      await audit(owner.id, "CREATE", "content", created.id);
    }
  } catch (e: unknown) {
    if (typeof e === "object" && e && "code" in e && (e as { code?: string }).code === "P2002") {
      return { error: "Mã nội dung đã tồn tại. Vui lòng chọn mã khác." };
    }
    throw e;
  }

  refresh();
  return { ok: id ? "Đã lưu thay đổi nội dung" : `Đã tạo nội dung "${data.title}"` };
}

export async function setContentStage(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const stage = z.enum(keys(CONTENT_STAGE)).parse(String(form.get("stage")));
  await db.content.update({ where: { id }, data: { stage, currentStep: stageToStep(stage) } });
  await audit(owner.id, "STAGE", "content", id);
  refresh();
}

export async function createContentVariant(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      parentId: z.string().min(1),
      variant: z.enum(keys(VARIANT_KIND)),
      title: required("Tiêu đề phiên bản"),
      channelId: z.string().default("").transform((v) => v || null),
    }),
    form,
  );
  if (!data) return { error };
  const parent = await db.content.findUniqueOrThrow({ where: { id: data.parentId } });
  const code = await generateCode();
  const child = await db.content.create({
    data: {
      code,
      title: data.title,
      parentId: parent.id,
      variant: data.variant,
      channelId: data.channelId ?? parent.channelId,
      projectId: parent.projectId,
      genre: parent.genre,
      topic: parent.topic,
      keywords: parent.keywords,
      hashtags: parent.hashtags,
      stage: "IDEA",
    },
  });
  await audit(owner.id, "CREATE_VARIANT", "content", child.id);
  refresh();
  return { ok: `Đã tạo phiên bản ${VARIANT_KIND[data.variant]} (${code})` };
}

export async function deleteContent(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const files = await db.contentFile.findMany({ where: { contentId: id } });
  await db.content.delete({ where: { id } });
  for (const f of files) await deleteStoredFile(f.storageKey);
  await audit(owner.id, "DELETE", "content", id);
  refresh();
  redirect("/contents");
}

export async function saveScript(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      contentId: z.string().min(1),
      body: z.string().trim().min(1, "Nội dung kịch bản không được để trống").max(100_000, "Kịch bản tối đa 100.000 ký tự"),
    }),
    form,
  );
  if (!data) return { error };
  const latest = await db.script.findFirst({
    where: { contentId: data.contentId },
    orderBy: { version: "desc" },
  });
  const version = (latest?.version ?? 0) + 1;
  await db.script.create({ data: { contentId: data.contentId, version, body: data.body } });
  await audit(owner.id, "SCRIPT_VERSION", "content", data.contentId);
  refresh();
  return { ok: `Đã lưu kịch bản phiên bản v${version}` };
}

export async function deleteScript(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const s = await db.script.delete({ where: { id } });
  await audit(owner.id, "DELETE_SCRIPT", "content", s.contentId);
  refresh();
}

export async function saveContentVersion(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      contentId: z.string().min(1),
      note: optional(300).default(null),
    }),
    form,
  );
  if (!data) return { error };
  const c = await db.content.findUniqueOrThrow({
    where: { id: data.contentId },
    include: {
      scripts: { orderBy: { version: "desc" }, take: 1 },
      steps: { orderBy: { position: "asc" } },
      _count: { select: { files: true } },
    },
  });
  const latest = await db.contentVersion.findFirst({
    where: { contentId: c.id },
    orderBy: { version: "desc" },
  });
  const version = (latest?.version ?? 0) + 1;
  await db.contentVersion.create({
    data: {
      contentId: c.id,
      version,
      note: data.note,
      snapshot: {
        title: c.title,
        stage: c.stage,
        variant: c.variant,
        topic: c.topic,
        keywords: c.keywords,
        hashtags: c.hashtags,
        productionCost: c.productionCost.toString(),
        latestScriptVersion: c.scripts[0]?.version ?? null,
        filesCount: c._count.files,
        stepsDone: c.steps.filter((s) => s.status === "DONE").length,
        stepsTotal: c.steps.length,
      },
    },
  });
  await audit(owner.id, "SNAPSHOT", "content", c.id);
  refresh();
  return { ok: `Đã lưu bản chụp v${version}` };
}

export async function uploadContentFile(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const contentId = String(form.get("contentId") ?? "");
  const kindRaw = String(form.get("kind") ?? "DOCUMENT");
  const file = form.get("file");
  if (!contentId) return { error: "Thiếu mã nội dung" };
  const kindCheck = z.enum(keys(FILE_KIND)).safeParse(kindRaw);
  if (!kindCheck.success) return { error: "Loại tệp không hợp lệ" };
  if (!(file instanceof File) || !file.size) return { error: "Vui lòng chọn tệp để tải lên" };

  try {
    const stored = await saveUploadedFile(file, "contents");
    const existing = await db.contentFile.findFirst({
      where: { contentId, kind: kindCheck.data, fileName: stored.fileName },
      orderBy: { version: "desc" },
    });
    const version = (existing?.version ?? 0) + 1;
    await db.contentFile.create({
      data: {
        contentId,
        kind: kindCheck.data,
        storageKey: stored.storageKey,
        fileName: stored.fileName,
        sizeBytes: stored.sizeBytes,
        version,
      },
    });
    await audit(owner.id, "UPLOAD_FILE", "content", contentId);
    refresh();
    return { ok: `Đã tải lên ${stored.fileName} (v${version})` };
  } catch (e: unknown) {
    return { error: e instanceof Error ? e.message : "Không thể tải tệp lên" };
  }
}

export async function deleteContentFile(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const file = await db.contentFile.delete({ where: { id } });
  await deleteStoredFile(file.storageKey);
  await audit(owner.id, "DELETE_FILE", "content", file.contentId);
  refresh();
}

export type StepCheckItem = { label: string; done: boolean };

export async function applyWorkflowToContent(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      contentId: z.string().min(1),
      workflowId: z.string().min(1, "Chọn một quy trình mẫu"),
      startDate: date.default(null),
    }),
    form,
  );
  if (!data) return { error };

  const wf = await db.productionWorkflow.findUnique({
    where: { id: data.workflowId },
    include: { steps: { orderBy: { position: "asc" } } },
  });
  if (!wf || !wf.steps.length) return { error: "Quy trình mẫu chưa có bước nào" };

  let cursor = data.startDate ?? today();
  await db.$transaction(async (tx) => {
    await tx.contentStep.deleteMany({ where: { contentId: data.contentId } });
    for (const s of wf.steps) {
      cursor = addDays(cursor, Math.max(0, s.defaultDays));
      await tx.contentStep.create({
        data: {
          contentId: data.contentId,
          position: s.position,
          name: s.name,
          status: "TODO",
          dueOn: cursor,
          checklist: s.checklist.map((label) => ({ label, done: false })),
        },
      });
    }
  });
  await audit(owner.id, "APPLY_WORKFLOW", "content", data.contentId);
  refresh();
  return { ok: `Đã áp dụng quy trình "${wf.name}" (${wf.steps.length} bước)` };
}

export async function addContentStep(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      contentId: z.string().min(1),
      name: required("Tên bước"),
      dueOn: date.default(null),
      note: optional(500).default(null),
    }),
    form,
  );
  if (!data) return { error };
  const last = await db.contentStep.findFirst({
    where: { contentId: data.contentId },
    orderBy: { position: "desc" },
  });
  await db.contentStep.create({
    data: {
      contentId: data.contentId,
      position: (last?.position ?? 0) + 1,
      name: data.name,
      dueOn: data.dueOn,
      note: data.note,
      checklist: [],
    },
  });
  await audit(owner.id, "ADD_STEP", "content", data.contentId);
  refresh();
  return { ok: "Đã thêm bước sản xuất" };
}

export async function updateContentStep(form: FormData) {
  await requireOwner();
  const id = String(form.get("id"));
  const op = String(form.get("op") ?? "status");
  if (op === "delete") {
    await db.contentStep.delete({ where: { id } });
  } else if (op === "status") {
    const status = z.enum(keys(STEP_STATUS)).parse(String(form.get("status")));
    await db.contentStep.update({ where: { id }, data: { status } });
  } else if (op === "toggle_check") {
    const idx = Number(form.get("index"));
    const step = await db.contentStep.findUniqueOrThrow({ where: { id } });
    const list = Array.isArray(step.checklist) ? ([...step.checklist] as StepCheckItem[]) : [];
    if (list[idx]) {
      list[idx] = { ...list[idx], done: !list[idx].done };
      await db.contentStep.update({ where: { id }, data: { checklist: list } });
    }
  } else if (op === "add_check") {
    const label = String(form.get("label") ?? "").trim();
    if (label) {
      const step = await db.contentStep.findUniqueOrThrow({ where: { id } });
      const list = Array.isArray(step.checklist) ? ([...step.checklist] as StepCheckItem[]) : [];
      list.push({ label: label.slice(0, 200), done: false });
      await db.contentStep.update({ where: { id }, data: { checklist: list } });
    }
  } else if (op === "note") {
    const note = String(form.get("note") ?? "").trim() || null;
    await db.contentStep.update({ where: { id }, data: { note } });
  }
  refresh();
}
