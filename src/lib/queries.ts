import { and, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { batches, expenses, sales, settings } from "@/db/schema";

/** Lọc theo lô hàng (nhiều lô); rỗng/undefined = tất cả */
export type BatchScope = number[] | undefined;
/** "1,3,x" → [1, 3] (bỏ giá trị không phải số nguyên dương, bỏ trùng) */
export const parseBatchIds = (s?: string) => [...new Set((s ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))];
const range = (from: string, to: string, b?: BatchScope) =>
  and(gte(sales.soldAt, from), lte(sales.soldAt, to), isNull(sales.deletedAt), b?.length ? inArray(sales.batchId, b) : undefined);
/** Chi phí thuộc các lô: gắn thẳng vào lô, hoặc gắn với đơn thuộc lô đó */
const xrange = (from: string, to: string, b?: BatchScope) =>
  and(
    gte(expenses.spentAt, from),
    lte(expenses.spentAt, to),
    isNull(expenses.deletedAt),
    b?.length
      ? or(inArray(expenses.batchId, b), sql`${expenses.saleId} in (select id from sales where batch_id in (${sql.join(b.map((i) => sql`${i}`), sql`, `)}))`)
      : undefined,
  );

/** Đơn đã hoàn (khách trả hàng): hàng về kho, không còn là đơn bán */
const notReturned = isNull(sales.returnedAt);
/** Phần tiền giữ lại sau khi hoàn = đã thu − đã hoàn lại khách */
const KEPT = sql`(${sales.paid} - ${sales.refundAmount})`;
/** Doanh thu ghi nhận: đơn bán hộ chỉ tính phần chênh (giá bán − giá chủ shop lấy lại); đơn đã hoàn chỉ còn phần tiền giữ lại */
const REV = sql`case when ${sales.returnedAt} is not null then ${KEPT} when ${sales.consigned} then ${sales.price} - ${sales.cost} else ${sales.price} end`;
/** Giá vốn ghi nhận: đơn bán hộ không có giá vốn (tiền trả chủ shop không phải chi phí của mình); đơn đã hoàn: hàng về kho nên không có giá vốn */
const COST = sql`case when ${sales.returnedAt} is not null or ${sales.consigned} then 0 else ${sales.cost} end`;
/** Lãi gộp của đơn (giá bán − giá vốn); đơn đã hoàn chỉ còn phần tiền giữ lại */
const GROSS = sql`case when ${sales.returnedAt} is not null then ${KEPT} else ${sales.price} - ${sales.cost} end`;

/** Lọc theo loại đơn: hàng của mình / bán hộ */
export type SaleKind = "own" | "consigned";
const kindCond = (k?: SaleKind) => (k === "own" ? eq(sales.consigned, false) : k === "consigned" ? eq(sales.consigned, true) : undefined);

/** Tổng hợp đơn bán hộ trong kỳ */
export async function getConsigned(from: string, to: string, b?: BatchScope) {
  const [r] = await db()
    .select({
      count: sql<number>`count(*)::int`,
      sold: sql<number>`coalesce(sum(${sales.price}),0)::float8`,
      payOwner: sql<number>`coalesce(sum(${sales.cost}),0)::float8`,
    })
    .from(sales)
    .where(and(range(from, to, b), eq(sales.consigned, true), notReturned));
  return { ...r, share: r.sold - r.payOwner };
}

/** Tổng chi phí khác trong kỳ */
export async function getExpenseTotal(from: string, to: string, b?: BatchScope) {
  const [r] = await db()
    .select({ total: sql<number>`coalesce(sum(${expenses.amount}),0)::float8` })
    .from(expenses)
    .where(xrange(from, to, b));
  return r.total;
}

/** Lợi nhuận ròng = doanh thu − giá vốn − chi phí khác */
export async function getSummary(from: string, to: string, b?: BatchScope) {
  const [[r], extra] = await Promise.all([
    db()
      .select({
        revenue: sql<number>`coalesce(sum(${REV}),0)::float8`,
        cost: sql<number>`coalesce(sum(${COST}),0)::float8`,
        // đơn đã hoàn không tính là đơn bán
        count: sql<number>`(count(*) filter (where ${sales.returnedAt} is null))::int`,
      })
      .from(sales)
      .where(range(from, to, b)),
    getExpenseTotal(from, to, b),
  ]);
  return {
    ...r,
    expenses: extra,
    profit: r.revenue - r.cost - extra,
    avg: r.count ? r.revenue / r.count : 0,
  };
}

export async function getSeries(from: string, to: string, days: number, b?: BatchScope) {
  const byMonth = days > 62;
  const key = byMonth
    ? sql<string>`to_char(${sales.soldAt}, 'YYYY-MM')`
    : sql<string>`to_char(${sales.soldAt}, 'YYYY-MM-DD')`;
  const xkey = byMonth
    ? sql<string>`to_char(${expenses.spentAt}, 'YYYY-MM')`
    : sql<string>`to_char(${expenses.spentAt}, 'YYYY-MM-DD')`;
  const [rows, xrows] = await Promise.all([
    db()
      .select({
        k: key,
        revenue: sql<number>`sum(${REV})::float8`,
        profit: sql<number>`sum(${GROSS})::float8`,
      })
      .from(sales)
      .where(range(from, to, b))
      .groupBy(key)
      .orderBy(key),
    db()
      .select({ k: xkey, total: sql<number>`sum(${expenses.amount})::float8` })
      .from(expenses)
      .where(xrange(from, to, b))
      .groupBy(xkey),
  ]);
  const map = new Map(rows.map((r) => [r.k, { ...r }]));
  for (const x of xrows) {
    const r = map.get(x.k) ?? { k: x.k, revenue: 0, profit: 0 };
    r.profit -= x.total;
    map.set(x.k, r);
  }
  const out: { label: string; revenue: number; profit: number }[] = [];
  const end = new Date(`${to}T00:00:00Z`);
  const cur = new Date(`${from}T00:00:00Z`);
  if (byMonth) cur.setUTCDate(1);
  while (cur <= end) {
    const iso = cur.toISOString().slice(0, 10);
    const k = byMonth ? iso.slice(0, 7) : iso;
    const r = map.get(k);
    out.push({
      label: byMonth ? `T${+k.slice(5)}/${k.slice(2, 4)}` : `${iso.slice(8)}/${iso.slice(5, 7)}`,
      revenue: r?.revenue ?? 0,
      profit: r?.profit ?? 0,
    });
    if (byMonth) cur.setUTCMonth(cur.getUTCMonth() + 1);
    else cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export async function getByCategory(from: string, to: string, b?: BatchScope) {
  return db()
    .select({
      name: sales.category,
      value: sql<number>`sum(${REV})::float8`,
    })
    .from(sales)
    .where(range(from, to, b))
    .groupBy(sales.category)
    .orderBy(desc(sql`sum(${REV})`));
}

export async function listSales(o: {
  from: string;
  to: string;
  category?: string;
  q?: string;
  debt?: boolean;
  id?: number;
  kind?: SaleKind;
  batches?: number[];
  /** chỉ các đơn đã hoàn */
  returned?: boolean;
  limit?: number;
  offset?: number;
}) {
  const conds = [range(o.from, o.to, o.batches), kindCond(o.kind)];
  if (o.category) conds.push(eq(sales.category, o.category));
  if (o.returned) conds.push(sql`${sales.returnedAt} is not null`);
  if (o.debt) conds.push(sql`${sales.paid} < ${sales.price} and ${sales.returnedAt} is null`);
  if (o.id) conds.push(eq(sales.id, o.id));
  if (o.q) {
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(sales.itemName, like), ilike(sales.customer, like))!);
  }
  const q = db()
    .select()
    .from(sales)
    .where(and(...conds))
    .orderBy(desc(sales.soldAt), desc(sales.id));
  return o.limit ? q.limit(o.limit).offset(o.offset ?? 0) : q;
}

/** Tổng hợp theo đúng bộ lọc đang áp dụng ở trang Đơn hàng */
export async function summarizeSales(o: { from: string; to: string; category?: string; q?: string; debt?: boolean; id?: number; kind?: SaleKind; batches?: number[]; returned?: boolean }) {
  const conds = [range(o.from, o.to, o.batches), kindCond(o.kind)];
  if (o.category) conds.push(eq(sales.category, o.category));
  if (o.returned) conds.push(sql`${sales.returnedAt} is not null`);
  if (o.debt) conds.push(sql`${sales.paid} < ${sales.price} and ${sales.returnedAt} is null`);
  if (o.id) conds.push(eq(sales.id, o.id));
  if (o.q) {
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(sales.itemName, like), ilike(sales.customer, like))!);
  }
  const [[r], [x]] = await Promise.all([
    db()
      .select({
        revenue: sql<number>`coalesce(sum(${REV}),0)::float8`,
        cost: sql<number>`coalesce(sum(${COST}),0)::float8`,
        owed: sql<number>`coalesce(sum(case when ${sales.returnedAt} is null then ${sales.price} - ${sales.paid} else 0 end),0)::float8`,
        // count: mọi dòng đang hiện (để phân trang); active: chỉ đơn chưa hoàn
        count: sql<number>`count(*)::int`,
        active: sql<number>`(count(*) filter (where ${sales.returnedAt} is null))::int`,
        returnedCount: sql<number>`(count(*) filter (where ${sales.returnedAt} is not null))::int`,
      })
      .from(sales)
      .where(and(...conds)),
    // chi phí gắn trực tiếp với các đơn đang lọc
    db()
      .select({ total: sql<number>`coalesce(sum(${expenses.amount}),0)::float8` })
      .from(expenses)
      .innerJoin(sales, eq(expenses.saleId, sales.id))
      .where(and(...conds, isNull(expenses.deletedAt))),
  ]);
  return { ...r, linked: x.total, profit: r.revenue - r.cost - x.total };
}

/** Tổng chi phí đã gắn với từng đơn: saleId → tổng đồng */
export async function expensesBySale(ids: number[]) {
  const m = new Map<number, number>();
  if (!ids.length) return m;
  const rows = await db()
    .select({ id: expenses.saleId, total: sql<number>`sum(${expenses.amount})::float8` })
    .from(expenses)
    .where(and(inArray(expenses.saleId, ids), isNull(expenses.deletedAt)))
    .groupBy(expenses.saleId);
  for (const r of rows) if (r.id != null) m.set(r.id, r.total);
  return m;
}

function xconds(o: { from: string; to: string; kind?: string; q?: string }) {
  const conds = [xrange(o.from, o.to)];
  if (o.kind) conds.push(eq(expenses.kind, o.kind));
  if (o.q) {
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(expenses.title, like), ilike(expenses.note, like), ilike(sales.itemName, like))!);
  }
  return and(...conds);
}

export async function listExpenses(o: { from: string; to: string; kind?: string; q?: string; limit?: number; offset?: number }) {
  const q = db()
    .select({ ...expensesCols, saleName: sales.itemName, batchName: batches.name })
    .from(expenses)
    .leftJoin(sales, and(eq(expenses.saleId, sales.id), isNull(sales.deletedAt)))
    .leftJoin(batches, and(eq(expenses.batchId, batches.id), isNull(batches.deletedAt)))
    .where(xconds(o))
    .orderBy(desc(expenses.spentAt), desc(expenses.id));
  return o.limit ? q.limit(o.limit).offset(o.offset ?? 0) : q;
}

const expensesCols = {
  id: expenses.id,
  spentAt: expenses.spentAt,
  title: expenses.title,
  kind: expenses.kind,
  amount: expenses.amount,
  saleId: expenses.saleId,
  batchId: expenses.batchId,
  note: expenses.note,
  createdAt: expenses.createdAt,
  deletedAt: expenses.deletedAt,
};

export async function summarizeExpenses(o: { from: string; to: string; kind?: string; q?: string }) {
  const [r] = await db()
    .select({
      total: sql<number>`coalesce(sum(${expenses.amount}),0)::float8`,
      count: sql<number>`count(*)::int`,
    })
    .from(expenses)
    .leftJoin(sales, and(eq(expenses.saleId, sales.id), isNull(sales.deletedAt)))
    .where(xconds(o));
  return r;
}

/** Các đơn gần đây để gắn chi phí vào */
export async function recentSaleOptions(limit = 80) {
  return db()
    .select({ id: sales.id, soldAt: sales.soldAt, itemName: sales.itemName, price: sales.price })
    .from(sales)
    .where(isNull(sales.deletedAt))
    .orderBy(desc(sales.createdAt), desc(sales.id))
    .limit(limit);
}

/** Công nợ toàn bộ (không phụ thuộc kỳ đang xem) */
export async function getDebt(today: string) {
  const [r] = await db()
    .select({
      total: sql<number>`coalesce(sum(${sales.price} - ${sales.paid}),0)::float8`,
      count: sql<number>`count(*)::int`,
      overdue: sql<number>`count(*) filter (where ${sales.dueAt} is not null and ${sales.dueAt} < ${today})::int`,
      overdueTotal: sql<number>`coalesce(sum(${sales.price} - ${sales.paid}) filter (where ${sales.dueAt} is not null and ${sales.dueAt} < ${today}),0)::float8`,
    })
    .from(sales)
    .where(and(sql`${sales.paid} < ${sales.price}`, isNull(sales.deletedAt), notReturned));
  return r;
}

/** Khoản nợ cần nhắc: đã quá hạn (mọi lúc) + sắp đến hạn trong vòng 3 ngày tới. Đơn không hẹn ngày thì không nhắc. */
export async function getDueAlerts(today: string, soonDays = 3) {
  const limit = new Date(new Date(`${today}T00:00:00Z`).getTime() + soonDays * 86400_000).toISOString().slice(0, 10);
  const rows = await db()
    .select({
      id: sales.id,
      itemName: sales.itemName,
      customer: sales.customer,
      dueAt: sales.dueAt,
      owed: sql<number>`(${sales.price} - ${sales.paid})::float8`,
    })
    .from(sales)
    .where(and(sql`${sales.paid} < ${sales.price}`, isNull(sales.deletedAt), sql`${sales.dueAt} is not null`, lte(sales.dueAt, limit), notReturned))
    .orderBy(sales.dueAt, sales.id);
  const t = new Date(`${today}T00:00:00Z`).getTime();
  return rows.map((r) => ({
    id: r.id,
    itemName: r.itemName,
    customer: r.customer,
    dueAt: r.dueAt as string,
    owed: r.owed,
    // âm = đã quá hạn bao nhiêu ngày; 0 = hôm nay; dương = còn bao nhiêu ngày
    days: Math.round((new Date(`${r.dueAt}T00:00:00Z`).getTime() - t) / 86400_000),
  }));
}

/** Toàn bộ khoản nợ chưa thu (kể cả chưa hẹn ngày) cho chuông nhắc nợ; dueAt/days = null nếu không hẹn ngày */
export async function getAllDebts(today: string) {
  const rows = await db()
    .select({
      id: sales.id,
      itemName: sales.itemName,
      customer: sales.customer,
      dueAt: sales.dueAt,
      owed: sql<number>`(${sales.price} - ${sales.paid})::float8`,
    })
    .from(sales)
    .where(and(sql`${sales.paid} < ${sales.price}`, isNull(sales.deletedAt), notReturned))
    .orderBy(sql`${sales.dueAt} asc nulls last`, sales.id);
  const t = new Date(`${today}T00:00:00Z`).getTime();
  return rows.map((r) => ({
    id: r.id,
    itemName: r.itemName,
    customer: r.customer,
    dueAt: r.dueAt,
    owed: r.owed,
    days: r.dueAt ? Math.round((new Date(`${r.dueAt}T00:00:00Z`).getTime() - t) / 86400_000) : null,
  }));
}

/** Doanh thu (giá bán) trong khoảng ngày */
export async function revenueBetween(from: string, to: string) {
  const [r] = await db()
    .select({ v: sql<number>`coalesce(sum(${REV}),0)::float8` })
    .from(sales)
    .where(range(from, to));
  return r.v;
}

export type BatchRow = {
  id: number;
  importedAt: string;
  name: string;
  supplier: string | null;
  totalCost: number;
  quantity: number;
  note: string | null;
  sold: number;
  remaining: number;
  revenue: number;
  /** Tổng chi phí ship gắn với lô (loại “Ship lô hàng”) và số khoản */
  shipCost: number;
  shipCount: number;
  /** Tổng giá vốn các vòng đã bán */
  costSold: number;
  /** Vốn còn nằm trong hàng tồn của lô (tính theo giá vốn từng vòng đã bán, đã gồm ship) */
  remainingCost: number;
  /** Giá vốn thực tế trên mỗi vòng (đã gồm ship lô) */
  unitCost: number;
  /** Doanh thu đã bán − (tiền nhập + ship lô): ≥ 0 nghĩa là đã thu hồi vốn */
  recouped: number;
};

/** Các lô hàng kèm số đã bán / còn lại (mỗi đơn chưa xoá gắn với lô = 1 vòng) */
export async function listBatches(): Promise<BatchRow[]> {
  const rows = await db()
    .select({
      id: batches.id,
      importedAt: batches.importedAt,
      name: batches.name,
      supplier: batches.supplier,
      totalCost: batches.totalCost,
      quantity: batches.quantity,
      note: batches.note,
      // đơn đã hoàn: hàng về kho nên không tính là vòng đã bán
      sold: sql<number>`(count(${sales.id}) filter (where ${sales.returnedAt} is null))::int`,
      // doanh thu của lô: đơn đã hoàn chỉ còn phần tiền giữ lại
      revenue: sql<number>`coalesce(sum(case when ${sales.returnedAt} is not null then ${KEPT} else ${sales.price} end),0)::float8`,
      // tổng giá vốn các vòng đã bán của lô (mỗi vòng có giá vốn riêng)
      costSold: sql<number>`coalesce(sum(case when ${sales.returnedAt} is not null then 0 else ${sales.cost} end),0)::float8`,
      // chi phí “Ship lô hàng” gắn với lô này
      shipCost: sql<number>`coalesce((select sum(${expenses.amount}) from ${expenses} where ${expenses.batchId} = ${batches.id} and ${expenses.deletedAt} is null),0)::float8`,
      shipCount: sql<number>`coalesce((select count(*) from ${expenses} where ${expenses.batchId} = ${batches.id} and ${expenses.deletedAt} is null),0)::int`,
    })
    .from(batches)
    .leftJoin(sales, and(eq(sales.batchId, batches.id), isNull(sales.deletedAt)))
    .where(isNull(batches.deletedAt))
    .groupBy(batches.id)
    .orderBy(desc(batches.importedAt), desc(batches.id));
  return rows.map((r) => {
    const remaining = r.quantity - r.sold;
    const landed = r.totalCost + r.shipCost;
    // ship chia theo tỉ lệ giá vốn: vòng giá vốn cao gánh nhiều ship hơn
    const soldLanded = r.costSold * (landed / r.totalCost);
    // vốn còn nằm trong hàng tồn = vốn cả lô − vốn các vòng đã bán (các vòng giá khác nhau nên không chia đều)
    const remainingCost = remaining <= 0 ? 0 : soldLanded > 0 && soldLanded < landed ? Math.round(landed - soldLanded) : Math.round((landed / r.quantity) * remaining);
    return {
    ...r,
    remainingCost,
    remaining,
    // giá vốn thực tế mỗi vòng = (tiền nhập + ship lô) / số vòng
    unitCost: Math.round((r.totalCost + r.shipCost) / r.quantity),
    recouped: r.revenue - r.totalCost - r.shipCost,
  };
  });
}

/** Lựa chọn lô cho form bán: lô còn hàng, cộng thêm lô hiện tại của đơn đang sửa */
export async function batchOptions() {
  const all = await listBatches();
  return all.map((b) => ({ id: b.id, name: b.name, importedAt: b.importedAt, remaining: b.remaining, quantity: b.quantity }));
}

export type BatchOption = Awaited<ReturnType<typeof batchOptions>>[number];

export async function getGoal() {
  const [r] = await db().select().from(settings).where(eq(settings.key, "monthly_goal"));
  return r ? Number(r.value) : 0;
}
