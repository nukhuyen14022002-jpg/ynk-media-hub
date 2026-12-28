import { z } from "zod";

export type State = { error?: string; ok?: string };

export const text = (max = 200) => z.string().trim().max(max, `Tối đa ${max} ký tự`);
export const required = (label: string, max = 200) => text(max).min(1, `${label} không được để trống`);
export const optional = (max = 2000) => text(max).transform((v) => v || null);
export const webUrl = text(500)
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Đường dẫn phải bắt đầu bằng http:// hoặc https://")
  .transform((v) => v || null);
export const date = z
  .union([z.literal(""), z.iso.date("Ngày không hợp lệ")])
  .transform((v) => (v ? new Date(v) : null));

export const requiredDate = z
  .iso.date("Vui lòng chọn ngày hợp lệ")
  .transform((v) => new Date(v));

export const dateTimeVN = z
  .string()
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v), "Ngày giờ không hợp lệ")
  .transform((v) => new Date(v.length === 16 ? `${v}:00+07:00` : `${v}+07:00`));

export const moneyOptional = z
  .string()
  .trim()
  .refine((v) => !v || /^\d{1,15}$/.test(v.replace(/[.,\s]/g, "")), "Số tiền phải là số nguyên không âm")
  .transform((v) => (v ? v.replace(/[.,\s]/g, "") : null));

export const moneyRequired = (label = "Số tiền") =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(/[.,\s]/g, ""))
    .refine((v) => /^\d{1,15}$/.test(v) && Number(v) > 0, `${label} phải là số nguyên dương`);

export const moneyZeroable = z
  .string()
  .trim()
  .default("0")
  .transform((v) => (v ? v.replace(/[.,\s]/g, "") : "0"))
  .refine((v) => /^\d{1,15}$/.test(v), "Số tiền phải là số nguyên không âm");

export const csvList = (prefix?: string) =>
  z
    .string()
    .default("")
    .transform((v) =>
      Array.from(
        new Set(
          v
            .split(/[,\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => (prefix && !s.startsWith(prefix) ? `${prefix}${s}` : s)),
        ),
      ),
    );

export function parse<T extends z.ZodType>(schema: T, form: FormData) {
  const r = schema.safeParse(Object.fromEntries(form));
  return r.success
    ? { data: r.data as z.output<T>, error: undefined }
    : { data: undefined, error: r.error.issues[0].message };
}

export function vnd(n: number | bigint | { toString(): string } | null | undefined) {
  if (n === null || n === undefined) return "0 ₫";
  return Number(n).toLocaleString("vi-VN") + " ₫";
}

export function formatBytes(bytes: number | bigint) {
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
