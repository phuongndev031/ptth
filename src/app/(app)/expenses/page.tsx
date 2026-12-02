import Link from "next/link";
import { ExpensesList } from "@/components/expenses-list";
import { NewExpenseButton } from "@/components/expense-dialog";
import { PeriodFilter } from "@/components/period-filter";
import { Select } from "@/components/ui/select";
import { EXPENSE_KINDS } from "@/lib/categories";
import { fmtDate, num } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { getSummary, listExpenses, recentSaleOptions, summarizeExpenses } from "@/lib/queries";

export const dynamic = "force-dynamic";

type SP = { p?: string; from?: string; to?: string; kind?: string; q?: string };
const LIMIT = 300;

export default async function Expenses({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { key, from, to } = resolvePeriod(sp);
  const kind = EXPENSE_KINDS.find((k) => k === sp.kind);
  const q = sp.q?.trim() || undefined;
  const [rows, sum, period, saleOpts] = await Promise.all([
    listExpenses({ from, to, kind, q, limit: LIMIT }),
    summarizeExpenses({ from, to, kind, q }),
    getSummary(from, to),
    recentSaleOptions(),
  ]);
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

      <section className="grid grid-cols-3 gap-3 lg:gap-4">
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Số khoản</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">{num(sum.count)}</p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Tổng chi phí</p>
          <p className="tnum mt-1.5 truncate text-lg font-bold text-[#a8483a] sm:text-2xl lg:text-[28px]">
            {num(sum.total)}
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">% doanh thu</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">
            {String(pct).replace(".", ",")}
            <span className="ml-0.5 text-base font-semibold text-gold">%</span>
          </p>
        </div>
      </section>

      <section className="card no-lift space-y-3 p-3 lg:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          <PeriodFilter base="/expenses" current={key} from={from} to={to} extra={{ kind, q }} />
          <form action="/expenses" className="flex flex-1 flex-wrap items-center gap-2 xl:max-w-[560px] xl:justify-end">
            <input type="hidden" name="p" value={key} />
            {key === "custom" && (
              <>
                <input type="hidden" name="from" value={from} />
                <input type="hidden" name="to" value={to} />
              </>
            )}
            <div className="relative min-w-[200px] flex-1">
              <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
              <input className="field has-icon" name="q" defaultValue={q} placeholder="Tìm nội dung, ghi chú, tên đơn…" />
            </div>
            <Select
              name="kind"
              className="w-full sm:w-52"
              ariaLabel="Loại chi phí"
              defaultValue={kind ?? ""}
              options={[{ value: "", label: "Tất cả loại" }, ...EXPENSE_KINDS.map((k) => ({ value: k, label: k }))]}
            />
            <button className="btn btn-jade">Lọc</button>
          </form>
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
            {filtered ? "Thử đổi từ khoá, loại chi phí hoặc mở rộng khoảng thời gian." : "Ghi lại tiền ship, hộp, băng dính… để lợi nhuận phản ánh đúng thực tế."}
          </p>
          <div className="mt-5">{filtered ? <Link href={keep({})} className="btn btn-ghost">Xoá bộ lọc</Link> : <NewExpenseButton sales={saleOpts} />}</div>
        </div>
      ) : (
        <>
          <ExpensesList rows={rows} sales={saleOpts} />
          {sum.count > LIMIT && (
            <p className="text-center text-sm text-muted">
              Đang hiện {LIMIT} khoản mới nhất trong tổng {num(sum.count)}. Thu hẹp khoảng thời gian để xem các khoản còn lại.
            </p>
          )}
        </>
      )}
    </div>
  );
}
