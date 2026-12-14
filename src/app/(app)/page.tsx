import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { FitNumber } from "@/components/fit-number";
import { ClickRow } from "@/components/click-row";
import { SaleRowActions } from "@/components/sale-dialog";
import { GoalCard } from "@/components/goal-card";
import { CategoryChart, RevenueChart } from "@/components/charts";
import { PeriodFilter } from "@/components/period-filter";
import { BatchFilter } from "@/components/batch-filter";
import { fmtDate, num, short, vnd } from "@/lib/format";
import { resolvePeriod, todayVN } from "@/lib/period";
import { expensesBySale, getByCategory, getConsigned, getDebt, getDueAlerts, getGoal, getSeries, getSummary, listBatches, listSales, revenueBetween } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ p?: string; from?: string; to?: string; b?: string }> }) {
  const sp = await searchParams;
  const { key, from, to, days } = resolvePeriod(sp);
  const allBatches = await listBatches();
  // ?b=1,3 → chỉ giữ các lô còn tồn tại
  const picked = [...new Set((sp.b ?? "").split(",").map(Number).filter((n) => Number.isInteger(n) && n > 0))].filter((id) =>
    allBatches.some((x) => x.id === id),
  );
  const [sum, series, cats, recent, cons] = await Promise.all([
    getSummary(from, to, picked),
    getSeries(from, to, days, picked),
    getByCategory(from, to, picked),
    listSales({ from, to, limit: 6, batches: picked }),
    getConsigned(from, to, picked),
  ]);
  const linked = await expensesBySale(recent.map((r) => r.id));
  const today = todayVN();
  const dayOfMonth = +today.slice(8);
  const daysInMonth = new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate();
  const [debt, goal, monthRev, alerts] = await Promise.all([
    getDebt(today),
    getGoal(),
    revenueBetween(today.slice(0, 8) + "01", today),
    getDueAlerts(today),
  ]);
  const soon = alerts.filter((a) => a.days >= 0);
  const soonTotal = soon.reduce((s, a) => s + a.owed, 0);
  const margin = sum.revenue ? Math.round((sum.profit / sum.revenue) * 100) : 0;

  return (
    <div className="page-in space-y-6 lg:space-y-7">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="eyebrow">Tổng quan</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Doanh thu cửa hàng</h1>
          <p className="mt-1 text-sm text-muted">
            Từ {fmtDate(from)} đến {fmtDate(to)}
          </p>
        </div>
        <div className="flex items-start gap-2.5">
          <div className="min-w-0 flex-1">
            <PeriodFilter base="/" current={key} from={from} to={to} extra={{ b: picked.join(",") }} />
          </div>
          <BatchFilter
            base="/"
            params={{ p: key, from: key === "custom" ? from : undefined, to: key === "custom" ? to : undefined }}
            options={allBatches.map((x) => ({ id: x.id, label: `${x.name} · ${fmtDate(x.importedAt)}` }))}
            selected={picked}
          />
        </div>
      </header>

      {/* KPI */}
      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4 lg:gap-5">
        <div className="jade-card col-span-2 flex min-h-44 flex-col justify-between p-6 lg:p-7">
          <p className="text-sm font-medium text-white/80">Doanh thu</p>
          <div>
            <FitNumber className="tnum text-[44px] font-bold leading-none tracking-tight md:text-6xl" min={24}>
              <CountUp value={sum.revenue} />
              <span className="ml-2 align-top text-[0.5em] font-semibold text-[#ecd48a]">₫</span>
            </FitNumber>
            <p className="mt-3 text-sm text-white/75">
              <CountUp value={sum.count} /> đơn · trung bình <CountUp value={sum.avg} fmt="vnd" />/đơn
            </p>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5 lg:p-6">
          <p className="stat-label">Lợi nhuận</p>
          <div>
            <FitNumber className="tnum mt-4 text-2xl font-bold tracking-tight text-jade md:text-[28px]">
              <CountUp value={sum.profit} />
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </FitNumber>
            <p className="mt-2 min-h-10 text-xs leading-relaxed text-muted sm:min-h-0">
              Ròng, biên <b className="text-gold"><CountUp value={margin} />%</b>
            </p>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-5 lg:p-6">
          <p className="stat-label">Tổng chi phí</p>
          <div>
            <FitNumber className="tnum mt-4 text-2xl font-bold tracking-tight md:text-[28px]">
              <CountUp value={sum.cost + sum.expenses} />
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </FitNumber>
            <p className="mt-2 min-h-10 text-xs leading-relaxed text-muted sm:min-h-0">
              Giá vốn <CountUp value={sum.cost} fmt="short" /> ·{" "}
              <Link href={`/expenses?p=${key}${key === "custom" ? `&from=${from}&to=${to}` : ""}`} className="font-medium text-jade hover:underline">
                Chi phí khác <CountUp value={sum.expenses} fmt="short" />
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Mục tiêu tháng + công nợ */}
      <section className="grid gap-5 xl:grid-cols-3">
        <GoalCard goal={goal} revenue={monthRev} day={dayOfMonth} daysInMonth={daysInMonth} month={+today.slice(5, 7)} />
        <Link href="/orders?status=debt" className="card group flex flex-col justify-between gap-4 p-5 lg:p-6">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="stat-label">Khách còn nợ</p>
              <span className="link-arrow text-sm font-medium text-jade">Xem →</span>
            </div>
            <FitNumber className={`tnum mt-3 text-[32px] font-bold leading-none tracking-tight ${debt.total > 0 ? "text-rose" : ""}`} min={20}>
              <CountUp value={debt.total} />
              <span className="ml-1 align-top text-sm font-semibold text-gold">₫</span>
            </FitNumber>
            <p className="mt-2 text-sm text-muted">
              {debt.count === 0 ? "Không có khoản nào chưa thu." : <><CountUp value={debt.count} /> đơn chưa thu đủ</>}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line bg-bg px-3.5 py-3">
              <p className="text-xs text-muted">Quá hạn</p>
              <p className={`tnum mt-1 text-[15px] font-bold leading-tight sm:text-base ${debt.overdue > 0 ? "text-rose" : ""}`}><CountUp value={debt.overdueTotal} fmt="short" /></p>
              <p className="mt-0.5 text-xs text-muted"><CountUp value={debt.overdue} /> đơn</p>
            </div>
            <div className="rounded-2xl border border-line bg-bg px-3.5 py-3">
              <p className="text-xs text-muted">Hạn 3 ngày tới</p>
              <p className="tnum mt-1 text-[15px] font-bold leading-tight sm:text-base"><CountUp value={soonTotal} fmt="short" /></p>
              <p className="mt-0.5 text-xs text-muted"><CountUp value={soon.length} /> đơn</p>
            </div>
          </div>
        </Link>
      </section>

      {/* Chart + category */}
      <section className="grid gap-5 xl:grid-cols-3">
        <div className="card p-5 xl:col-span-2 lg:p-6">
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

      {/* Bán hộ (tách riêng) */}
      {cons.count > 0 && (
        <Link href={`/orders?kind=consigned&p=${key}${key === "custom" ? `&from=${from}&to=${to}` : ""}`} className="card group block p-5 lg:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-serif text-2xl font-semibold">Bán hộ</h2>
            <span className="link-arrow text-sm font-medium text-jade">Xem đơn →</span>
          </div>
          <p className="mt-1 text-xs text-muted">Doanh thu &amp; lợi nhuận ở trên chỉ cộng phần chênh của các đơn này.</p>
          {(() => {
            const total = Math.max(1, cons.sold);
            const ownerPct = Math.min(100, Math.max(0, Math.round((cons.payOwner / total) * 100)));
            const myPct = 100 - ownerPct;
            return (
              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-x-4 gap-y-0.5 max-sm:flex-col">
                  <p className="text-sm text-muted">
                    <b className="tnum text-base text-ink"><CountUp value={cons.count} /></b> đơn bán hộ · tổng tiền bán
                  </p>
                  <p className="tnum text-xl font-bold leading-tight sm:text-lg">
                    <CountUp value={cons.sold} fmt="vnd" />
                  </p>
                </div>
                {/* Thanh chia: tổng tiền bán = trả chủ shop + phần của bạn */}
                <div className="mt-3 flex h-4 overflow-hidden rounded-full bg-bg" role="img" aria-label={`Trả chủ shop ${ownerPct}%, phần của bạn ${myPct}%`}>
                  <div className="h-full bg-gold/70" style={{ width: `${ownerPct}%` }} />
                  <div className="h-full bg-jade" style={{ width: `${myPct}%` }} />
                </div>
                {/* Điện thoại: mỗi ô một hàng (nhãn trái, số tiền phải) để số đầy đủ không bị tràn; từ sm: 2 cột */}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 sm:gap-3">
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-bg px-3.5 py-3 sm:block">
                    <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted"><i className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold/70" /><span>Phải trả chủ shop · {ownerPct}%</span></p>
                    <p className="tnum whitespace-nowrap text-base font-bold sm:mt-1 sm:text-lg"><CountUp value={cons.payOwner} fmt="vnd" /></p>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-jade/30 bg-jade-soft px-3.5 py-3 sm:block">
                    <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted"><i className="h-2.5 w-2.5 shrink-0 rounded-full bg-jade" /><span>Phần của bạn · {myPct}%</span></p>
                    <p className="tnum whitespace-nowrap text-base font-bold text-jade sm:mt-1 sm:text-lg"><CountUp value={cons.share} fmt="vnd" /></p>
                  </div>
                </div>
              </div>
            );
          })()}
        </Link>
      )}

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
              <ClickRow key={s.id} className="hover-row flex items-center gap-4 py-3.5">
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
                <SaleRowActions sale={s} hideButtons />
              </ClickRow>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
