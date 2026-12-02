import Link from "next/link";
import { OrdersList } from "@/components/orders-list";
import { PeriodFilter } from "@/components/period-filter";
import { NewSaleButton } from "@/components/sale-dialog";
import { Select } from "@/components/ui/select";
import { CATEGORIES } from "@/lib/categories";
import { fmtDate, num, vnd } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { expensesBySale, listSales, summarizeSales } from "@/lib/queries";

export const dynamic = "force-dynamic";

type SP = { p?: string; from?: string; to?: string; category?: string; q?: string; status?: string };
const LIMIT = 300;

export default async function Orders({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const per = resolvePeriod(sp);
  const { key } = per;
  const debt = sp.status === "debt";
  // Xem công nợ: bỏ giới hạn kỳ, vì khoản nợ cũ vẫn phải đòi
  const from = debt ? "2000-01-01" : per.from;
  const to = debt ? "2999-12-31" : per.to;
  const category = CATEGORIES.find((c) => c === sp.category);
  const q = sp.q?.trim() || undefined;
  const [rows, sum] = await Promise.all([
    listSales({ from, to, category, q, debt, limit: LIMIT }),
    summarizeSales({ from, to, category, q, debt }),
  ]);
  const linked = Object.fromEntries(await expensesBySale(rows.map((r) => r.id)));

  const keep = (o: { category?: string; q?: string }) => {
    const u = new URLSearchParams({ p: key });
    if (key === "custom") (u.set("from", per.from), u.set("to", per.to));
    if (debt) u.set("status", "debt");
    if (o.category) u.set("category", o.category);
    if (o.q) u.set("q", o.q);
    return `/orders?${u}`;
  };
  const exportQs = new URLSearchParams({ p: key, from: per.from, to: per.to });
  if (category) exportQs.set("category", category);
  if (q) exportQs.set("q", q);
  const filtered = !!(q || category || debt);

  return (
    <div className="page-in space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Danh sách</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Đơn hàng</h1>
          <p className="mt-1 text-sm text-muted">
            {debt ? "Tất cả thời gian · các đơn chưa thu đủ tiền" : `Từ ${fmtDate(from)} đến ${fmtDate(to)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Link href={debt ? keep({ category, q }).replace(/&?status=debt/, "") : keep({ category, q }) + "&status=debt"} className={`btn ${debt ? "btn-jade" : "btn-ghost"}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Công nợ
        </Link>
        <a href={`/api/export?${exportQs}`} className="btn btn-ghost">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
          </svg>
          Xuất CSV
        </a>
        </div>
      </header>

      {/* Tổng hợp theo bộ lọc */}
      <section className="grid grid-cols-3 gap-3 lg:gap-4">
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Số đơn</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">{num(sum.count)}</p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">{debt ? "Giá trị đơn" : "Doanh thu"}</p>
          <p className="tnum mt-1.5 truncate text-lg font-bold sm:text-2xl lg:text-[28px]">
            {num(sum.revenue)}
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">{debt ? "Còn phải thu" : "Lợi nhuận"}</p>
          <p className={`tnum mt-1.5 truncate text-lg font-bold sm:text-2xl lg:text-[28px] ${debt ? "text-[#a8483a]" : "text-jade"}`}>
            {num(debt ? sum.owed : sum.profit)}
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
      </section>

      {/* Bộ lọc */}
      <section className="card no-lift space-y-3 p-3 lg:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          {debt ? (
            <p className="px-1 py-2 text-sm text-muted">Đang xem mọi đơn chưa thu đủ, không giới hạn theo kỳ.</p>
          ) : (
            <PeriodFilter base="/orders" current={key} from={per.from} to={per.to} extra={{ category, q }} />
          )}
          <form action="/orders" className="flex flex-1 flex-wrap items-center gap-2 xl:max-w-[560px] xl:justify-end">
            <input type="hidden" name="p" value={key} />
            {debt && <input type="hidden" name="status" value="debt" />}
            {key === "custom" && (
              <>
                <input type="hidden" name="from" value={per.from} />
                <input type="hidden" name="to" value={per.to} />
              </>
            )}
            <div className="relative min-w-[200px] flex-1">
              <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4 4" />
              </svg>
              <input className="field has-icon" name="q" defaultValue={q} placeholder="Tìm sản phẩm hoặc khách hàng…" />
            </div>
            <Select
              name="category"
              className="w-full sm:w-52"
              ariaLabel="Loại sản phẩm"
              defaultValue={category ?? ""}
              options={[{ value: "", label: "Tất cả loại" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
            />
            <button className="btn btn-jade">Lọc</button>
          </form>
        </div>

        {filtered && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
            <span className="text-muted">Đang lọc:</span>
            {debt && (
              <Link href={keep({ category, q }).replace(/&?status=debt/, "")} className="chip-x">
                Còn nợ <span aria-hidden>✕</span>
              </Link>
            )}
            {category && (
              <Link href={keep({ q })} className="chip-x">
                {category} <span aria-hidden>✕</span>
              </Link>
            )}
            {q && (
              <Link href={keep({ category })} className="chip-x">
                “{q}” <span aria-hidden>✕</span>
              </Link>
            )}
            <Link href={keep({}).replace(/&?status=debt/, "")} className="ml-auto text-jade hover:underline">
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
          <h2 className="mt-4 font-serif text-2xl font-semibold">{filtered ? "Không tìm thấy đơn phù hợp" : "Chưa có đơn nào trong kỳ này"}</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">
            {filtered ? "Thử đổi từ khoá, loại sản phẩm hoặc mở rộng khoảng thời gian." : "Ghi lại đơn bán đầu tiên để bắt đầu theo dõi doanh thu."}
          </p>
          <div className="mt-5">{filtered ? <Link href={keep({}).replace(/&?status=debt/, "")} className="btn btn-ghost">Xoá bộ lọc</Link> : <NewSaleButton />}</div>
        </div>
      ) : (
        <>
          <OrdersList rows={rows} linked={linked} />
          {sum.count > LIMIT && (
            <p className="text-center text-sm text-muted">
              Đang hiện {LIMIT} đơn mới nhất trong tổng {num(sum.count)} đơn. Thu hẹp khoảng thời gian để xem các đơn còn lại.
            </p>
          )}
          <p className="sr-only">Tổng doanh thu {vnd(sum.revenue)}</p>
        </>
      )}
    </div>
  );
}
