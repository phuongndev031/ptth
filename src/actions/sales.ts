"use server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { sales } from "@/db/schema";
import { CATEGORIES } from "@/lib/categories";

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
  note: z.string().trim().max(1000).optional(),
});

export type FormState = { error?: string; ok?: boolean; n?: number } | undefined;

export async function saveSale(_: FormState, fd: FormData): Promise<FormState> {
  const r = schema.safeParse(Object.fromEntries(fd));
  if (!r.success) return { error: r.error.issues[0].message };
  const { payMode, paid: deposit, dueAt, ...d } = r.data;

  let paid = d.price;
  if (payMode === "none") paid = 0;
  if (payMode === "deposit") {
    if (deposit <= 0) return { error: "Nhập số tiền khách đã cọc" };
    if (deposit >= d.price) return { error: "Tiền cọc phải nhỏ hơn giá bán (nếu đã trả đủ, chọn “Thu đủ”)" };
    paid = deposit;
  }
  if (dueAt && !isoDate.test(dueAt)) return { error: "Ngày hẹn thu không hợp lệ" };

  const row = {
    ...d,
    paid,
    dueAt: paid < d.price && dueAt ? dueAt : null,
    customer: d.customer || null,
    note: d.note || null,
  };
  const id = Number(fd.get("id"));
  if (id) await db().update(sales).set(row).where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  else await db().insert(sales).values(row);
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}

/** Ghi nhận khách trả thêm một khoản cho đơn đang nợ / đã cọc */
export async function collectPayment(_: FormState, fd: FormData): Promise<FormState> {
  const id = Number(fd.get("id"));
  const amount = Number(String(fd.get("amount") ?? "").replace(/[^\d]/g, "") || 0);
  if (!id) return { error: "Thiếu đơn hàng" };
  if (amount <= 0) return { error: "Nhập số tiền khách trả" };
  // cộng dồn, không vượt quá giá bán; thu đủ thì bỏ ngày hẹn
  await db()
    .update(sales)
    .set({
      paid: sql`least(${sales.paid} + ${amount}, ${sales.price})`,
      dueAt: sql`case when ${sales.paid} + ${amount} >= ${sales.price} then null else ${sales.dueAt} end`,
    })
    .where(and(eq(sales.id, id), isNull(sales.deletedAt)));
  revalidatePath("/", "layout");
  return { ok: true, n: Date.now() };
}

export async function deleteSale(id: number) {
  await db().update(sales).set({ deletedAt: new Date() }).where(eq(sales.id, id));
  revalidatePath("/", "layout");
}
