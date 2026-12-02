"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { EXPENSE_KINDS } from "@/lib/categories";
import type { FormState } from "./sales";

const schema = z.object({
  spentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ"),
  title: z.string().trim().min(1, "Nhập nội dung chi phí").max(200),
  kind: z.enum(EXPENSE_KINDS),
  amount: z.preprocess(
    (v) => Number(String(v ?? "").replace(/[^\d]/g, "") || 0),
    z.number().int().min(1, "Nhập số tiền").max(1e13),
  ),
  saleId: z.preprocess((v) => (v ? Number(v) : null), z.number().int().positive().nullable()),
  note: z.string().trim().max(1000).optional(),
});

export async function saveExpense(_: FormState, fd: FormData): Promise<FormState> {
  const r = schema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const v = { ...r.data, note: r.data.note || null };
  const id = Number(fd.get("id"));
  try {
    if (id) await db().update(expenses).set(v).where(eq(expenses.id, id));
    else await db().insert(expenses).values(v);
  } catch {
    return { error: "Không lưu được (đơn gắn kèm có thể đã bị xoá)." };
  }
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}

export async function deleteExpense(id: number) {
  await db().update(expenses).set({ deletedAt: new Date() }).where(eq(expenses.id, id));
  revalidatePath("/", "layout");
}
