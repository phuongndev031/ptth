"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { batches, sales } from "@/db/schema";
import { BATCH_DEFS, diff, logAudit } from "@/lib/audit";
import { zodErrors, type FormState } from "@/lib/form-state";

const money = z.preprocess(
  (v) => Number(String(v ?? "").replace(/[^\d]/g, "") || 0),
  z.number().int().min(0).max(1e13),
);
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const schema = z.object({
  importedAt: z.string().regex(isoDate, "Ngày nhập không hợp lệ"),
  name: z.string().trim().min(1, "Nhập tên lô hàng").max(200),
  supplier: z.string().trim().max(200).optional(),
  totalCost: money.refine((n) => n > 0, "Nhập tổng tiền nhập"),
  quantity: z.preprocess(
    (v) => Number(String(v ?? "").replace(/[^\d]/g, "") || 0),
    z.number().int().min(1, "Nhập số lượng vòng").max(100000),
  ),
  note: z.string().trim().max(1000).optional(),
});

export type BatchState = FormState;

export async function saveBatch(_: BatchState, fd: FormData): Promise<BatchState> {
  const r = schema.safeParse(Object.fromEntries(fd));
  if (!r.success) return zodErrors(r.error);
  const d = r.data;
  const row = { ...d, supplier: d.supplier || null, note: d.note || null };
  const id = Number(fd.get("id"));
  if (id) {
    const [{ sold }] = await db()
      .select({ sold: sql<number>`count(*)::int` })
      .from(sales)
      .where(and(eq(sales.batchId, id), isNull(sales.deletedAt)));
    if (d.quantity < sold) return { errors: { quantity: `Lô này đã bán ${sold} vòng, số lượng không thể nhỏ hơn ${sold}` } };
    const [old] = await db().select().from(batches).where(and(eq(batches.id, id), isNull(batches.deletedAt)));
    await db().update(batches).set(row).where(and(eq(batches.id, id), isNull(batches.deletedAt)));
    if (old) {
      const changes = diff(old, row, BATCH_DEFS);
      if (changes.length) await logAudit({ entity: "batch", entityId: id, action: "update", title: row.name, changes });
    }
  } else {
    const [{ id: newId }] = await db().insert(batches).values(row).returning({ id: batches.id });
    await logAudit({ entity: "batch", entityId: newId, action: "create", title: row.name, changes: diff(null, row, BATCH_DEFS) });
  }
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}

/** Xoá mềm lô; các đơn đã bán từ lô này chuyển về “không thuộc lô” */
export async function deleteBatch(id: number) {
  const [old] = await db().select({ name: batches.name }).from(batches).where(and(eq(batches.id, id), isNull(batches.deletedAt)));
  await db().update(sales).set({ batchId: null }).where(eq(sales.batchId, id));
  await db().update(batches).set({ deletedAt: new Date() }).where(eq(batches.id, id));
  if (old) await logAudit({ entity: "batch", entityId: id, action: "delete", title: old.name });
  revalidatePath("/", "layout");
}
