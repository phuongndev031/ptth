"use server";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { batches, sales } from "@/db/schema";
import { batchName, diff, logAudit, SALE_DEFS } from "@/lib/audit";
import { CATEGORIES } from "@/lib/categories";
import { zodErrors, type FormState as FS } from "@/lib/form-state";
import { fmtDate, vnd } from "@/lib/format";

const money = z.preprocess(
  (v) => Number(String(v ?? "").replace(/[^\d]/g, "") || 0),
  z.number().int().min(0).max(1e13),
);
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const schema = z.object({
  soldAt: z.string().regex(isoDate, "Ngày không hợp lệ"),
  itemName: z.string().trim().min(1, "Nhập tên sản phẩm").max(200),
  category: z.enum(CATEGORIES),
  price: money.refine((n) => n > 0, "Nhập giá bán"),
  cost: money,
  payMode: z.enum(["full", "deposit", "none"]).default("full"),
  paid: money,
  dueAt: z.string().trim().optional(),
  customer: z.string().trim().max(200).optional(),
  consigned: z.preprocess((v) => v === "1", z.boolean()),
  ownerName: z.string().trim().max(200).optional(),
  note: z.string().trim().max(1000).optional(),
});

export type FormState = FS;

export async function saveSale(prev: FormState, fd: FormData): Promise<FormState> {
  try {
    return await saveSaleInner(prev, fd);
  } catch (err) {
    // Lỗi kết nối / hết thời gian chờ database: báo ngay thay vì để form quay "Đang lưu…" mãi
    console.error("saveSale failed", err);
    return { error: "Kết nối tới máy chủ bị chậm hoặc gián đoạn. Đơn có thể đã được lưu, hãy xem danh sách đơn hàng trước khi lưu lại để tránh trùng." };
  }
}

async function saveSaleInner(_: FormState, fd: FormData): Promise<FormState> {
  const r = schema.safeParse(Object.fromEntries(fd));
  // Kiểm tra một lượt, báo mọi ô sai cùng lúc
  const errors: Record<string, string> = r.success ? {} : (zodErrors(r.error).errors ?? {});
  const digits = (k: string) => Number(String(fd.get(k) ?? "").replace(/[^\d]/g, "") || 0);
  if (fd.get("payMode") === "deposit" && !errors.paid) {
    const dep = digits("paid");
    if (dep <= 0) errors.paid = "Nhập số tiền khách đã cọc";
    else if (!errors.price && dep >= digits("price")) errors.paid = "Tiền cọc phải nhỏ hơn giá bán (nếu đã trả đủ, chọn “Thu đủ”)";
  }
  if (fd.get("consigned") !== "1" && !String(fd.get("batchId") ?? "")) errors.batchId = "Chọn lô hàng (hoặc “Không thuộc lô”)";
  if (!r.success && !Object.keys(errors).length) return zodErrors(r.error);
  if (Object.keys(errors).length || !r.success) return { errors };
  const { payMode, paid: deposit, dueAt, ...d } = r.data;

  let paid = d.price;
  if (payMode === "none") paid = 0;
  if (payMode === "deposit") {
    if (deposit <= 0) return { errors: { paid: "Nhập số tiền khách đã cọc" } };
    if (deposit >= d.price) return { errors: { paid: "Tiền cọc phải nhỏ hơn giá bán (nếu đã trả đủ, chọn “Thu đủ”)" } };
    paid = deposit;
  }
  if (dueAt && !isoDate.test(dueAt)) return { errors: { dueAt: "Ngày hẹn thu không hợp lệ" } };

  // Lô hàng: bắt buộc chọn ("none" = không thuộc lô)
  const rawBatch = String(fd.get("batchId") ?? "");
  const id = Number(fd.get("id"));
  let batchId: number | null = null;
  // Đơn bán hộ là hàng của chủ shop, không thuộc lô nhập của mình
  if (!d.consigned && !rawBatch) return { errors: { batchId: "Chọn lô hàng (hoặc “Không thuộc lô”)" } };
  if (!d.consigned && rawBatch !== "none") {
    batchId = Number(rawBatch);
    if (!Number.isInteger(batchId) || batchId <= 0) return { errors: { batchId: "Lô hàng không hợp lệ" } };
    // hai truy vấn độc lập: chạy song song để đỡ một lượt chờ mạng
    const [[b], [{ sold }]] = await Promise.all([
      db()
        .select({ quantity: batches.quantity })
        .from(batches)
        .where(and(eq(batches.id, batchId), isNull(batches.deletedAt))),
      // số vòng đã bán từ lô, không tính chính đơn đang sửa
      db()
        .select({ sold: sql<number>`count(*)::int` })
        .from(sales)
        .where(and(eq(sales.batchId, batchId), isNull(sales.deletedAt), isNull(sales.returnedAt), id ? ne(sales.id, id) : undefined)),
    ]);
    if (!b) return { errors: { batchId: "Lô hàng không tồn tại" } };
    if (sold >= b.quantity) return { errors: { batchId: "Lô này đã bán hết, hãy chọn lô khác" } };
  }

  const row = {
    ...d,
    batchId,
    ownerName: d.consigned ? d.ownerName || null : null,
    paid,
    dueAt: paid < d.price && dueAt ? dueAt : null,
    customer: d.customer || null,
    note: d.note || null,
  };
  const after = { ...row, batch: await batchName(batchId) };
  if (id) {
    const [old] = await db().select().from(sales).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
    if (old?.returnedAt) return { error: "Đơn này đã hoàn hàng. Hãy huỷ hoàn trước khi sửa đơn." };
    await db().update(sales).set(row).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
    if (old) {
      const changes = diff({ ...old, batch: await batchName(old.batchId) }, after, SALE_DEFS);
      if (changes.length) await logAudit({ entity: "sale", entityId: id, action: "update", title: row.itemName, changes });
    }
  } else {
    const [{ id: newId }] = await db().insert(sales).values(row).returning({ id: sales.id });
    await logAudit({ entity: "sale", entityId: newId, action: "create", title: row.itemName, changes: diff(null, after, SALE_DEFS) });
  }
  // Không revalidate ở đây: dựng lại trang trong chính action làm modal phải chờ cả trang tải xong mới đóng.
  // Client sẽ tự router.refresh() sau khi đóng modal (xem useSaved).
  return { ok: true, n: Date.now() };
}

/** Ghi nhận khách trả thêm một khoản cho đơn đang nợ / đã cọc */
export async function collectPayment(_: FormState, fd: FormData): Promise<FormState> {
  const id = Number(fd.get("id"));
  const amount = Number(String(fd.get("amount") ?? "").replace(/[^\d]/g, "") || 0);
  if (!id) return { error: "Thiếu đơn hàng" };
  if (amount <= 0) return { errors: { amount: "Nhập số tiền khách trả" } };
  const [old] = await db().select().from(sales).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  if (old?.returnedAt) return { error: "Đơn này đã hoàn hàng nên không thu thêm tiền được." };
  // cộng dồn, không vượt quá giá bán; thu đủ thì bỏ ngày hẹn
  await db()
    .update(sales)
    .set({
      paid: sql`least(${sales.paid} + ${amount}, ${sales.price})`,
      dueAt: sql`case when ${sales.paid} + ${amount} >= ${sales.price} then null else ${sales.dueAt} end`,
    })
    .where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  if (old) {
    const [now] = await db().select().from(sales).where(eq(sales.id, id));
    const changes = diff(old, now, SALE_DEFS.filter((d) => d.key === "paid" || d.key === "dueAt"));
    await logAudit({ entity: "sale", entityId: id, action: "payment", title: old.itemName, changes });
  }
  return { ok: true, n: Date.now() };
}

/**
 * Khách trả hàng: đánh dấu đơn đã hoàn (hàng về kho), ghi số tiền hoàn lại khách (≤ số khách đã trả).
 * Phần giữ lại (đã thu − đã hoàn) vẫn tính là doanh thu / lợi nhuận.
 */
export async function returnSale(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const id = Number(fd.get("id"));
    if (!id) return { error: "Thiếu đơn hàng" };
    const returnedAt = String(fd.get("returnedAt") ?? "");
    const reason = String(fd.get("reason") ?? "").trim().slice(0, 500);
    const refund = Number(String(fd.get("refund") ?? "").replace(/[^\d]/g, "") || 0);
    const errors: Record<string, string> = {};
    if (!isoDate.test(returnedAt)) errors.returnedAt = "Chọn ngày hoàn";
    const [old] = await db().select().from(sales).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
    if (!old) return { error: "Đơn hàng không còn tồn tại" };
    if (old.returnedAt) return { error: "Đơn này đã được hoàn rồi" };
    if (!isoDate.test(returnedAt) || returnedAt < old.soldAt) errors.returnedAt = errors.returnedAt ?? "Ngày hoàn không được trước ngày bán";
    if (refund > old.paid) errors.refund = `Không hoàn quá số khách đã trả (${vnd(old.paid)})`;
    if (Object.keys(errors).length) return { errors };
    await db()
      .update(sales)
      .set({ returnedAt, refundAmount: refund, returnReason: reason || null, dueAt: null })
      .where(and(eq(sales.id, id), isNull(sales.deletedAt), isNull(sales.returnedAt)));
    await logAudit({
      entity: "sale",
      entityId: id,
      action: "return",
      title: old.itemName,
      changes: [
        { label: "Ngày hoàn", from: null, to: fmtDate(returnedAt) },
        { label: "Đã hoàn lại khách", from: null, to: vnd(refund) },
        { label: "Phần giữ lại", from: null, to: vnd(old.paid - refund) },
        ...(reason ? [{ label: "Lý do", from: null, to: reason }] : []),
      ],
    });
    return { ok: true, n: Date.now() };
  } catch (err) {
    console.error("returnSale failed", err);
    return { error: "Kết nối tới máy chủ bị chậm hoặc gián đoạn. Hãy xem lại trạng thái đơn trước khi thử lại." };
  }
}

/** Huỷ hoàn (bấm nhầm): đơn trở lại là đơn đã bán bình thường */
export async function unreturnSale(id: number) {
  const [old] = await db().select().from(sales).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  if (!old?.returnedAt) return;
  await db().update(sales).set({ returnedAt: null, refundAmount: 0, returnReason: null }).where(eq(sales.id, id));
  await logAudit({
    entity: "sale",
    entityId: id,
    action: "unreturn",
    title: old.itemName,
    changes: [{ label: "Hoàn hàng", from: `Đã hoàn ${vnd(old.refundAmount)}`, to: "Đã huỷ hoàn" }],
  });
}

export async function deleteSale(id: number) {
  const [old] = await db().select({ itemName: sales.itemName }).from(sales).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  await db().update(sales).set({ deletedAt: new Date() }).where(eq(sales.id, id));
  if (old) await logAudit({ entity: "sale", entityId: id, action: "delete", title: old.itemName });
  revalidatePath("/", "layout");
}
