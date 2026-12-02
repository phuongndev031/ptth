import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { ExpensesList } from "@/components/expenses-list";
import { NewExpenseButton } from "@/components/expense-dialog";
import { PAGE_SIZE, Pagination, pageOf } from "@/components/pagination";
import { PeriodFilter } from "@/components/period-filter";
import { ListFilter } from "@/components/list-filter";
import { EXPENSE_KINDS } from "@/lib/categories";
import { fmtDate, num } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { getSummary, listExpenses, recentSaleOptions, summarizeExpenses } from "@/lib/queries";

export const dynamic = "force-dynamic";

type SP = { p?: string; from?: string; to?: string; kind?: string; q?: string; page?: string };

export default async function Expenses({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { key, from, to } = resolvePeriod(sp);
  const kind = EXPENSE_KINDS.find((k) => k === sp.kind);
  const q = sp.q?.trim() || undefined;
  const [sum, period, saleOpts] = await Promise.all([
    summarizeExpenses({ from, to, kind, q }),
    getSummary(from, to),
    recentSaleOptions(),
  ]);
  const page = Math.min(pageOf(sp.page), Math.max(1, Math.ceil(sum.count / PAGE_SIZE)));
  const rows = await listExpenses({ from, to, kind, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const pageHref = (p: number) => {
    const u = new URLSearchParams({ p: key });
    if (key === "custom") (u.set("from", from), u.set("to", to));
    if (kind) u.set("kind", kind);
    if (q) u.set("q", q);
    if (p > 1) u.set("page", String(p));
    return `/expenses?${u}`;
  };
  const pct = period.revenue ? Math.round((sum.total / period.revenue) * 1000) / 10 : 0;

  const keep = (o: { kind?: string; q?: string }) => {
    const u = new URLSearchParams({ p: key });
    if (key === "custom") (u.set("from", from), u.set("to", to));
    if (o.kind) u.set("kind", o.kind);
    if (o.q) u.set("q", o.q);
    return `/expenses?${u}`;
  };
  const filtered = !!(q || kind);

  return (
    <div className="page-in space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Chi phí</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Chi phí khác</h1>
          <p className="mt-1 text-sm text-muted">
            Từ {fmtDate(from)} đến {fmtDate(to)} · trừ thẳng vào lợi nhuận
          </p>
        </div>
        <NewExpenseButton sales={saleOpts} />
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
        <div className="card col-span-2 flex items-center justify-between p-4 sm:col-span-1 sm:block lg:p-5">
          <p className="stat-label">Số khoản</p>
          <p className="tnum text-2xl font-bold sm:mt-1.5 lg:text-[28px]"><CountUp value={sum.count} /></p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Tổng chi phí</p>
          <p className="tnum mt-1.5 truncate text-xl font-bold text-[#a8483a] sm:text-2xl lg:text-[28px]">
            <CountUp value={sum.total} />
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">% doanh thu</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">
            <CountUp value={pct} decimals={Number.isInteger(pct) ? 0 : 1} />
            <span className="ml-0.5 text-base font-semibold text-gold">%</span>
          </p>
        </div>
      </section>

      <section className="card no-lift space-y-3 p-3 lg:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          <PeriodFilter base="/expenses" current={key} from={from} to={to} extra={{ kind, q }} />
          <ListFilter
            base="/expenses"
            params={{ p: key, from: key === "custom" ? from : undefined, to: key === "custom" ? to : undefined }}
            q={q ?? ""}
            category={kind ?? ""}
            catParam="kind"
            placeholder="Tìm nội dung, ghi chú, tên đơn…"
            categoryLabel="Loại chi phí"
            options={[{ value: "", label: "Tất cả loại" }, ...EXPENSE_KINDS.map((k) => ({ value: k, label: k }))]}
          />
        </div>

        {filtered && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
            <span className="text-muted">Đang lọc:</span>
            {kind && (
              <Link href={keep({ q })} className="chip-x">
                {kind} <span aria-hidden>✕</span>
              </Link>
            )}
            {q && (
              <Link href={keep({ kind })} className="chip-x">
                “{q}” <span aria-hidden>✕</span>
              </Link>
            )}
            <Link href={keep({})} className="ml-auto text-jade hover:underline">
              Xoá tất cả
            </Link>
          </div>
        )}
      </section>

      {rows.length === 0 ? (
        <div className="card no-lift flex flex-col items-center px-6 py-16 text-center">
          <svg width="76" height="76" viewBox="0 0 48 48" aria-hidden>
            <defs>
              <radialGradient id="eg" cx="32%" cy="26%" r="85%">
                <stop offset="0" stopColor="#8ee0c0" />
                <stop offset=".5" stopColor="#2c9a76" />
                <stop offset="1" stopColor="#0b3d2e" />
              </radialGradient>
            </defs>
            <circle cx="24" cy="24" r="21" fill="url(#eg)" opacity=".9" />
            <circle cx="24" cy="24" r="8" fill="var(--surface)" stroke="#c8a85a" strokeWidth="1.2" />
          </svg>
          <h2 className="mt-4 font-serif text-2xl font-semibold">{filtered ? "Không tìm thấy khoản nào" : "Chưa có chi phí trong kỳ này"}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {filtered ? "Thử đổi từ khoá, loại chi phí hoặc mở rộng khoảng thời gian." : "Ghi lại tiền ship, kiểm định… để lợi nhuận phản ánh đúng thực tế."}
          </p>
          <div className="mt-5">{filtered ? <Link href={keep({})} className="btn btn-ghost">Xoá bộ lọc</Link> : <NewExpenseButton sales={saleOpts} />}</div>
        </div>
      ) : (
        <>
          <ExpensesList rows={rows} sales={saleOpts} />
          <Pagination page={page} total={sum.count} href={pageHref} unit="khoản" />
        </>
      )}
    </div>
  );
}
