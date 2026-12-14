import { eq } from "drizzle-orm";
import { db } from "@/db";
import { auditLog, batches, sales, type AuditChange } from "@/db/schema";
import { fmtDate, num, vnd } from "./format";

export type AuditEntity = "sale" | "batch" | "expense";
export type AuditAction = "create" | "update" | "delete" | "payment" | "return" | "unreturn";

type Def = { key: string; label: string; fmt?: (v: unknown) => string };
type View = Record<string, unknown>;

const text = (v: unknown) => String(v);
const empty = (v: unknown) => v === null || v === undefined || v === "";

export const SALE_DEFS: Def[] = [
  { key: "itemName", label: "Sản phẩm" },
  { key: "category", label: "Loại" },
  { key: "soldAt", label: "Ngày bán", fmt: (v) => fmtDate(String(v)) },
  { key: "consigned", label: "Hình thức", fmt: (v) => (v ? "Bán hộ" : "Hàng của mình") },
  { key: "ownerName", label: "Chủ shop" },
  { key: "batch", label: "Lô hàng" },
  { key: "price", label: "Giá bán", fmt: (v) => vnd(Number(v)) },
  { key: "cost", label: "Giá vốn / giá thu lại", fmt: (v) => vnd(Number(v)) },
  { key: "paid", label: "Đã thu", fmt: (v) => vnd(Number(v)) },
  { key: "dueAt", label: "Hẹn thu nốt", fmt: (v) => fmtDate(String(v)) },
  { key: "customer", label: "Khách hàng" },
  { key: "note", label: "Ghi chú" },
];

export const EXPENSE_DEFS: Def[] = [
  { key: "title", label: "Nội dung" },
  { key: "kind", label: "Loại" },
  { key: "spentAt", label: "Ngày chi", fmt: (v) => fmtDate(String(v)) },
  { key: "amount", label: "Số tiền", fmt: (v) => vnd(Number(v)) },
  { key: "sale", label: "Gắn với đơn" },
  { key: "batch", label: "Thuộc lô hàng" },
  { key: "note", label: "Ghi chú" },
];

export const BATCH_DEFS: Def[] = [
  { key: "name", label: "Tên / mã lô" },
  { key: "importedAt", label: "Ngày nhập", fmt: (v) => fmtDate(String(v)) },
  { key: "supplier", label: "Nhà cung cấp" },
  { key: "totalCost", label: "Tổng tiền nhập", fmt: (v) => vnd(Number(v)) },
  { key: "quantity", label: "Số vòng", fmt: (v) => num(Number(v)) },
  { key: "note", label: "Ghi chú" },
];

const show = (d: Def, v: unknown): string | null => (empty(v) ? null : (d.fmt ?? text)(v));

/** Các trường khác nhau giữa bản cũ và bản mới (before = null: tạo mới, liệt kê mọi trường có giá trị) */
export function diff(before: View | null, after: View, defs: Def[]): AuditChange[] {
  const out: AuditChange[] = [];
  for (const d of defs) {
    const a = show(d, before?.[d.key]);
    const b = show(d, after[d.key]);
    if (before ? a !== b : b !== null) out.push({ label: d.label, from: before ? a : null, to: b });
  }
  return out;
}

export async function batchName(id: number | null): Promise<string | null> {
  if (!id) return null;
  const [r] = await db().select({ n: batches.name }).from(batches).where(eq(batches.id, id));
  return r?.n ?? null;
}
export async function saleName(id: number | null): Promise<string | null> {
  if (!id) return null;
  const [r] = await db().select({ n: sales.itemName }).from(sales).where(eq(sales.id, id));
  return r?.n ?? null;
}

/** Ghi lịch sử; lỗi ghi log không được làm hỏng thao tác chính */
export async function logAudit(e: {
  entity: AuditEntity;
  entityId: number;
  action: AuditAction;
  title: string;
  changes?: AuditChange[];
}) {
  try {
    await db().insert(auditLog).values({ ...e, changes: e.changes ?? [] });
  } catch (err) {
    console.error("audit log failed", err);
  }
}
