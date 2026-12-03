"use server";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { expenses } from "@/db/schema";
import { batchName, diff, EXPENSE_DEFS, logAudit, saleName } from "@/lib/audit";
import { EXPENSE_KINDS } from "@/lib/categories";
import { zodErrors, type FormState } from "@/lib/form-state";

const schema = z.object({
  spentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ"),
  title: z.string().trim().min(1, "Nhập nội dung chi phí").max(200),
  kind: z.enum(EXPENSE_KINDS),
  amount: z.preprocess(
    (v) => Number(String(v ?? "").replace(/[^\d]/g, "") || 0),
    z.number().int().min(1, "Nhập số tiền").max(1e13),
  ),
  saleId: z.preprocess((v) => (v ? Number(v) : null), z.number().int().positive().nullable()),
  batchId: z.preprocess((v) => (v ? Number(v) : null), z.number().int().positive().nullable()),
  note: z.string().trim().max(1000).optional(),
});

const SHIP_BATCH = "Ship lô hàng";

export async function saveExpense(_: FormState, fd: FormData): Promise<FormState> {
  const r = schema.safeParse(Object.fromEntries(fd));
  // Kiểm tra một lượt, báo mọi ô sai cùng lúc (không bắt người dùng sửa xong ô này mới thấy ô kia)
  const errors: Record<string, string> = r.success ? {} : (zodErrors(r.error).errors ?? {});
  if (fd.get("kind") === SHIP_BATCH && !Number(fd.get("batchId"))) errors.batchId = "Chọn lô hàng cho khoản ship này";
  if (!r.success && !Object.keys(errors).length) return zodErrors(r.error);
  if (Object.keys(errors).length || !r.success) return { errors };
  // Ship lô hàng thì gắn với lô (không gắn đơn); các loại khác thì ngược lại
  const isShipBatch = r.data.kind === SHIP_BATCH;
  const v = {
    ...r.data,
    saleId: isShipBatch ? null : r.data.saleId,
    batchId: isShipBatch ? r.data.batchId : null,
    note: r.data.note || null,
  };
  const id = Number(fd.get("id"));
  try {
    const after = { ...v, sale: await saleName(v.saleId), batch: await batchName(v.batchId) };
    if (id) {
      const [old] = await db().select().from(expenses).where(and(eq(expenses.id, id), isNull(expenses.deletedAt)));
      await db().update(expenses).set(v).where(eq(expenses.id, id));
      if (old) {
        const changes = diff({ ...old, sale: await saleName(old.saleId), batch: await batchName(old.batchId) }, after, EXPENSE_DEFS);
        if (changes.length) await logAudit({ entity: "expense", entityId: id, action: "update", title: v.title, changes });
      }
    } else {
      const [{ id: newId }] = await db().insert(expenses).values(v).returning({ id: expenses.id });
      await logAudit({ entity: "expense", entityId: newId, action: "create", title: v.title, changes: diff(null, after, EXPENSE_DEFS) });
    }
  } catch {
    return { error: "Không lưu được (đơn gắn kèm có thể đã bị xoá)." };
  }
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}

export async function deleteExpense(id: number) {
  const [old] = await db().select({ title: expenses.title }).from(expenses).where(and(eq(expenses.id, id), isNull(expenses.deletedAt)));
  await db().update(expenses).set({ deletedAt: new Date() }).where(eq(expenses.id, id));
  if (old) await logAudit({ entity: "expense", entityId: id, action: "delete", title: old.title });
  revalidatePath("/", "layout");
}
