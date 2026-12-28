import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB

export function uploadRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "uploads");
}

function safeSegment(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^\.+/, "").slice(0, 120) || "file";
}

export function resolveStoragePath(storageKey: string) {
  const normalized = storageKey.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..")) throw new Error("Đường dẫn tệp không hợp lệ");
  const root = uploadRoot();
  const full = path.resolve(/*turbopackIgnore: true*/ root, normalized);
  if (!full.startsWith(root + path.sep) && full !== root) {
    throw new Error("Truy cập tệp ngoài thư mục cho phép");
  }
  return full;
}

export async function saveUploadedFile(file: File, bucket: "vault" | "contents" | "tasks") {
  if (!file || !file.size) throw new Error("Vui lòng chọn tệp hợp lệ");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Tệp vượt quá giới hạn 100 MB");
  const fileName = safeSegment(file.name);
  const storageKey = `${bucket}/${Date.now()}-${randomUUID().slice(0, 8)}-${fileName}`;
  const full = resolveStoragePath(storageKey);
  await mkdir(path.dirname(full), { recursive: true });
  const buf = Buffer.from(await file.arrayBuffer());
  await writeFile(full, buf);
  return { storageKey, fileName: file.name.slice(0, 200), sizeBytes: BigInt(buf.byteLength) };
}

export async function readStoredFile(storageKey: string) {
  const full = resolveStoragePath(storageKey);
  return readFile(full);
}

export async function deleteStoredFile(storageKey: string) {
  try {
    const full = resolveStoragePath(storageKey);
    await unlink(full);
  } catch {
    // Tệp có thể đã bị xóa thủ công khỏi đĩa
  }
}

export function mimeFromName(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  const map: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".srt": "text/plain; charset=utf-8",
    ".csv": "text/csv; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".webm": "video/webm",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".zip": "application/zip",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  };
  return map[ext] ?? "application/octet-stream";
}
