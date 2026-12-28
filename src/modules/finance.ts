"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { moneyRequired, optional, parse, required, requiredDate, type State } from "@/lib/forms";
import { TX_TYPE, keys } from "@/lib/labels";

const refresh = () => revalidatePath("/", "layout");

export async function saveTransaction(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(
    z.object({
      type: z.enum(keys(TX_TYPE)),
      category: required("Danh mục", 120),
      amount: moneyRequired("Số tiền"),
      occurredOn: requiredDate,
      note: optional(1000).default(null),
      channelId: z.string().default("").transform((v) => v || null),
      projectId: z.string().default("").transform((v) => v || null),
    }),
    form,
  );
  if (!data) return { error };

  if (id) {
    await db.financialTransaction.update({ where: { id }, data });
    await audit(owner.id, "UPDATE", "financial_transaction", id);
  } else {
    const row = await db.financialTransaction.create({ data });
    await audit(owner.id, "CREATE", "financial_transaction", row.id);
  }
  refresh();
  return { ok: id ? "Đã cập nhật giao dịch" : "Đã ghi nhận giao dịch" };
}

export async function deleteTransaction(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.financialTransaction.delete({ where: { id } });
  await audit(owner.id, "DELETE", "financial_transaction", id);
  refresh();
}

export async function saveBudget(_: State, form: FormData): Promise<State> {
  const owner = await requireOwner();
  const id = String(form.get("id") ?? "");
  const { data, error } = parse(
    z
      .object({
        projectId: z.string().default("").transform((v) => v || null),
        category: optional(120).default(null),
        periodStart: requiredDate,
        periodEnd: requiredDate,
        amount: moneyRequired("Hạn mức ngân sách"),
      })
      .refine((b) => b.periodStart <= b.periodEnd, "Ngày kết thúc phải sau hoặc bằng ngày bắt đầu"),
    form,
  );
  if (!data) return { error };

  if (id) {
    await db.budget.update({ where: { id }, data });
    await audit(owner.id, "UPDATE", "budget", id);
  } else {
    const row = await db.budget.create({ data });
    await audit(owner.id, "CREATE", "budget", row.id);
  }
  refresh();
  return { ok: id ? "Đã cập nhật ngân sách" : "Đã thiết lập ngân sách" };
}

export async function deleteBudget(form: FormData) {
  const owner = await requireOwner();
  const id = String(form.get("id"));
  await db.budget.delete({ where: { id } });
  await audit(owner.id, "DELETE", "budget", id);
  refresh();
}
