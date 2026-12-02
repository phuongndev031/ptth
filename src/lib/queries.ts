import { and, desc, eq, gte, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { expenses, sales, settings } from "@/db/schema";

const range = (from: string, to: string) => and(gte(sales.soldAt, from), lte(sales.soldAt, to), isNull(sales.deletedAt));
const xrange = (from: string, to: string) => and(gte(expenses.spentAt, from), lte(expenses.spentAt, to), isNull(expenses.deletedAt));

/** Tổng chi phí khác trong kỳ */
export async function getExpenseTotal(from: string, to: string) {
  const [r] = await db()
    .select({ total: sql<number>`coalesce(sum(${expenses.amount}),0)::float8` })
    .from(expenses)
    .where(xrange(from, to));
  return r.total;
}

/** Lợi nhuận ròng = doanh thu − giá vốn − chi phí khác */
export async function getSummary(from: string, to: string) {
  const [[r], extra] = await Promise.all([
    db()
      .select({
        revenue: sql<number>`coalesce(sum(${sales.price}),0)::float8`,
        cost: sql<number>`coalesce(sum(${sales.cost}),0)::float8`,
        count: sql<number>`count(*)::int`,
      })
      .from(sales)
      .where(range(from, to)),
    getExpenseTotal(from, to),
  ]);
  return {
    ...r,
    expenses: extra,
    profit: r.revenue - r.cost - extra,
    avg: r.count ? r.revenue / r.count : 0,
  };
}

export async function getSeries(from: string, to: string, days: number) {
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
        revenue: sql<number>`sum(${sales.price})::float8`,
        profit: sql<number>`sum(${sales.price} - ${sales.cost})::float8`,
      })
      .from(sales)
      .where(range(from, to))
      .groupBy(key)
      .orderBy(key),
    db()
      .select({ k: xkey, total: sql<number>`sum(${expenses.amount})::float8` })
      .from(expenses)
      .where(xrange(from, to))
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

export async function getByCategory(from: string, to: string) {
  return db()
    .select({
      name: sales.category,
      value: sql<number>`sum(${sales.price})::float8`,
    })
    .from(sales)
    .where(range(from, to))
    .groupBy(sales.category)
    .orderBy(desc(sql`sum(${sales.price})`));
}

export async function listSales(o: {
  from: string;
  to: string;
  category?: string;
  q?: string;
  debt?: boolean;
  limit?: number;
}) {
  const conds = [range(o.from, o.to)];
  if (o.category) conds.push(eq(sales.category, o.category));
  if (o.debt) conds.push(sql`${sales.paid} < ${sales.price}`);
  if (o.q) {
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(sales.itemName, like), ilike(sales.customer, like))!);
  }
  const q = db()
    .select()
    .from(sales)
    .where(and(...conds))
    .orderBy(desc(sales.soldAt), desc(sales.id));
  return o.limit ? q.limit(o.limit) : q;
}

/** Tổng hợp theo đúng bộ lọc đang áp dụng ở trang Đơn hàng */
export async function summarizeSales(o: { from: string; to: string; category?: string; q?: string; debt?: boolean }) {
  const conds = [range(o.from, o.to)];
  if (o.category) conds.push(eq(sales.category, o.category));
  if (o.debt) conds.push(sql`${sales.paid} < ${sales.price}`);
  if (o.q) {
    const like = `%${o.q.replace(/[%_]/g, "")}%`;
    conds.push(or(ilike(sales.itemName, like), ilike(sales.customer, like))!);
  }
  const [[r], [x]] = await Promise.all([
    db()
      .select({
        revenue: sql<number>`coalesce(sum(${sales.price}),0)::float8`,
        cost: sql<number>`coalesce(sum(${sales.cost}),0)::float8`,
        owed: sql<number>`coalesce(sum(${sales.price} - ${sales.paid}),0)::float8`,
        count: sql<number>`count(*)::int`,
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

export async function listExpenses(o: { from: string; to: string; kind?: string; q?: string; limit?: number }) {
  const q = db()
    .select({ ...expensesCols, saleName: sales.itemName })
    .from(expenses)
    .leftJoin(sales, and(eq(expenses.saleId, sales.id), isNull(sales.deletedAt)))
    .where(xconds(o))
    .orderBy(desc(expenses.spentAt), desc(expenses.id));
  return o.limit ? q.limit(o.limit) : q;
}

const expensesCols = {
  id: expenses.id,
  spentAt: expenses.spentAt,
  title: expenses.title,
  kind: expenses.kind,
  amount: expenses.amount,
  saleId: expenses.saleId,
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
    .orderBy(desc(sales.soldAt), desc(sales.id))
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
    .where(and(sql`${sales.paid} < ${sales.price}`, isNull(sales.deletedAt)));
  return r;
}

/** Doanh thu (giá bán) trong khoảng ngày */
export async function revenueBetween(from: string, to: string) {
  const [r] = await db()
    .select({ v: sql<number>`coalesce(sum(${sales.price}),0)::float8` })
    .from(sales)
    .where(range(from, to));
  return r.v;
}

export async function getGoal() {
  const [r] = await db().select().from(settings).where(eq(settings.key, "monthly_goal"));
  return r ? Number(r.value) : 0;
}
