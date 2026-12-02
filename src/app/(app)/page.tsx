import Link from "next/link";
import { GoalCard } from "@/components/goal-card";
import { CategoryChart, RevenueChart } from "@/components/charts";
import { PeriodFilter } from "@/components/period-filter";
import { fmtDate, num, short, vnd } from "@/lib/format";
import { resolvePeriod, todayVN } from "@/lib/period";
import { expensesBySale, getByCategory, getDebt, getGoal, getSeries, getSummary, listSales, revenueBetween } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ p?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { key, from, to, days } = resolvePeriod(sp);
  const [sum, series, cats, recent] = await Promise.all([
    getSummary(from, to),
    getSeries(from, to, days),
    getByCategory(from, to),
    listSales({ from, to, limit: 6 }),
  ]);
  const linked = await expensesBySale(recent.map((r) => r.id));
  const today = todayVN();
  const dayOfMonth = +today.slice(8);
  const daysInMonth = new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate();
  const [debt, goal, monthRev] = await Promise.all([
    getDebt(today),
    getGoal(),
    revenueBetween(today.slice(0, 8) + "01", today),
  ]);
  const margin = sum.revenue ? Math.round((sum.profit / sum.revenue) * 100) : 0;

  return (
    <div className="page-in space-y-6 lg:space-y-7">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">Tổng quan</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Doanh thu cửa hàng</h1>
          <p className="mt-1 text-sm text-muted">
            Từ {fmtDate(from)} đến {fmtDate(to)}
          </p>
        </div>
        <PeriodFilter base="/" current={key} from={from} to={to} />
      </header>

      {/* KPI */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        <div className="jade-card col-span-2 flex min-h-44 flex-col justify-between p-6 lg:p-7">
          <p className="text-sm font-medium text-white/80">Doanh thu</p>
          <div>
            <p className="tnum text-[44px] font-bold leading-none tracking-tight md:text-6xl">
              {num(sum.revenue)}
              <span className="ml-2 align-top text-xl font-semibold text-[#ecd48a] md:text-2xl">₫</span>
            </p>
            <p className="mt-3 text-sm text-white/75">
              {num(sum.count)} đơn · trung bình {vnd(sum.avg)}/đơn
            </p>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5 lg:p-6">
          <p className="stat-label">Lợi nhuận</p>
          <div>
            <p className="tnum mt-4 text-2xl font-bold tracking-tight text-jade md:text-[28px]">
              {num(sum.profit)}
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </p>
            <p className="mt-2 text-xs text-muted">
              Ròng, biên <b className="text-gold">{margin}%</b>
            </p>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5 lg:p-6">
          <p className="stat-label">Tổng chi phí</p>
          <div>
            <p className="tnum mt-4 text-2xl font-bold tracking-tight md:text-[28px]">
              {num(sum.cost + sum.expenses)}
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Giá vốn {short(sum.cost)} ·{" "}
              <Link href={`/expenses?p=${key}${key === "custom" ? `&from=${from}&to=${to}` : ""}`} className="font-medium text-jade hover:underline">
                Chi phí khác {short(sum.expenses)}
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Mục tiêu tháng + công nợ */}
      <section className="grid gap-5 lg:grid-cols-3">
        <GoalCard goal={goal} revenue={monthRev} day={dayOfMonth} daysInMonth={daysInMonth} month={+today.slice(5, 7)} />
        <Link href="/orders?status=debt" className="card group flex flex-col justify-between p-5 lg:p-6">
          <p className="stat-label">Khách còn nợ</p>
          <div>
            <p className={`tnum mt-4 text-2xl font-bold tracking-tight md:text-[28px] ${debt.total > 0 ? "text-[#a8483a]" : ""}`}>
              {num(debt.total)}
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {debt.count === 0 ? (
                "Không có khoản nào chưa thu."
              ) : (
                <>
                  {debt.count} đơn chưa thu đủ
                  {debt.overdue > 0 && (
                    <>
                      {" "}· <b className="text-[#a8483a]">{debt.overdue} quá hạn ({short(debt.overdueTotal)})</b>
                    </>
                  )}
                  <span className="ml-1 text-jade transition-transform group-hover:translate-x-1 inline-block">→</span>
                </>
              )}
            </p>
          </div>
        </Link>
      </section>

      {/* Chart + category */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2 lg:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-semibold">Diễn biến doanh thu</h2>
            <div className="flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-jade" />Doanh thu</span>
              <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-gold" />Lợi nhuận</span>
            </div>
          </div>
          <RevenueChart data={series} />
        </div>
        <div className="card p-5 lg:p-6">
          <h2 className="mb-4 font-serif text-2xl font-semibold">Theo loại sản phẩm</h2>
          <CategoryChart data={cats} />
        </div>
      </section>

      {/* Recent */}
      <section className="card p-5 lg:p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-semibold">Đơn gần đây</h2>
          <Link href="/orders" className="link-arrow text-sm font-medium text-jade">Xem tất cả →</Link>
        </div>
        {recent.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted">
            Chưa có đơn nào trong kỳ này.
            <br />
            Bấm “+ Bán hàng” để thêm đơn đầu tiên.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id} className="hover-row flex items-center gap-4 py-3.5">
                <div className="avatar hidden h-10 w-10 shrink-0 place-items-center rounded-full bg-jade-soft text-sm font-semibold text-jade sm:grid">
                  {s.category[0]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{s.itemName}</p>
                  <p className="text-xs text-muted">
                    {fmtDate(s.soldAt)} · {s.category}
                    {s.customer ? ` · ${s.customer}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="tnum font-semibold">{vnd(s.price)}</p>
                  <p className="tnum text-xs text-jade">+{vnd(s.price - s.cost - (linked.get(s.id) ?? 0))}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
