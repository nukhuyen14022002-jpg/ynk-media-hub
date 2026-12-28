"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { csvList, parse, required, type State } from "@/lib/forms";
import { FILE_KIND, keys } from "@/lib/labels";
import { deleteStoredFile, saveUploadedFile } from "@/lib/storage";

const refresh = () => revalidatePath("/", "layout");

function normalizeFolder(raw: string) {
  const clean = raw.trim().replace(/\\/g, "/").replace(/\/+/g, "/");
  if (!clean || clean === "/") return "/";
  return "/" + clean.replace(/^\/+|\/+$/g, "");
}

export async function uploadDocument(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Vui lòng chọn tệp để tải lên" };

  const { data, error } = parse(
    z.object({
      title: z.string().trim().max(200).default(""),
      folder: z.string().trim().max(200).default("/"),
      kind: z.enum(keys(FILE_KIND)).default("DOCUMENT"),
      tags: csvList().default([]),
      projectId: z.string().default("").transform((v) => v || null),
    }),
    form,
  );
  if (!data) return { error };

  try {
    const stored = await saveUploadedFile(file, "vault");
    const title = data.title || stored.fileName;
    const folder = normalizeFolder(data.folder);
    const existing = await db.document.findFirst({
      where: { title, folder },
      orderBy: { version: "desc" },
    });
    const version = (existing?.version ?? 0) + 1;
    const doc = await db.document.create({
      data: {
        title,
        folder,
        kind: data.kind,
        storageKey: stored.storageKey,
        sizeBytes: stored.sizeBytes,
        tags: data.tags,
        version,
        projectId: data.projectId,
      },
    });
    await audit(owner.id, "UPLOAD", "document", doc.id);
    refresh();
    return { ok: `Đã lưu "${title}" (v${version}) vào ${folder}` };
  } catch (e: unknown) {
    return { error: e instanceof Error ? e.message : "Không thể tải tệp lên" };
  }
}

export async function updateDocument(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const { data, error } = parse(
    z.object({
      id: z.string().min(1),
      title: required("Tên tài liệu"),
      folder: z.string().trim().max(200).default("/"),
      kind: z.enum(keys(FILE_KIND)).default("DOCUMENT"),
      tags: csvList().default([]),
      projectId: z.string().default("").transform((v) => v || null),
    }),
    form,
  );
  if (!data) return { error };

  await db.document.update({
    where: { id: data.id },
    data: {
      title: data.title,
      folder: normalizeFolder(data.folder),
      kind: data.kind,
      tags: data.tags,
      projectId: data.projectId,
    },
  });
  await audit(owner.id, "UPDATE", "document", data.id);
  refresh();
  return { ok: "Đã cập nhật thông tin tài liệu" };
}

export async function deleteDocument(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  const doc = await db.document.delete({ where: { id } });
  await deleteStoredFile(doc.storageKey);
  await audit(owner.id, "DELETE", "document", id);
  refresh();
}
