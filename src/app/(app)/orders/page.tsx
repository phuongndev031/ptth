import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { OrdersList } from "@/components/orders-list";
import { PAGE_SIZE, Pagination, pageOf } from "@/components/pagination";
import { PeriodFilter } from "@/components/period-filter";
import { NewSaleButton } from "@/components/sale-dialog";
import { ListFilter } from "@/components/list-filter";
import { CATEGORIES } from "@/lib/categories";
import { fmtDate, num, vnd } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { expensesBySale, listBatches, listSales, parseBatchIds, summarizeSales } from "@/lib/queries";
import { BatchFilter } from "@/components/batch-filter";

export const dynamic = "force-dynamic";

type SP = { p?: string; from?: string; to?: string; category?: string; q?: string; status?: string; ret?: string; id?: string; page?: string; kind?: string; b?: string };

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
  // Từ chuông nhắc nợ: chỉ đúng một đơn (?id=…), bỏ qua nếu không phải số
  const id = /^\d+$/.test(sp.id ?? "") ? Number(sp.id) : undefined;
  const kind = sp.kind === "own" || sp.kind === "consigned" ? sp.kind : undefined;
  const allBatches = await listBatches();
  const picked = parseBatchIds(sp.b).filter((bid) => allBatches.some((x) => x.id === bid));
  const bParam = picked.length ? picked.join(",") : undefined;
  const returned = sp.ret === "1";
  const sum = await summarizeSales({ from, to, category, q, debt, id, kind, batches: picked, returned });
  const page = Math.min(pageOf(sp.page), Math.max(1, Math.ceil(sum.count / PAGE_SIZE)));
  const rows = await listSales({ from, to, category, q, debt, id, kind, batches: picked, returned, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const pageHref = (p: number) => {
    const u = new URLSearchParams({ p: key });
    if (returned) u.set("ret", "1");
    if (key === "custom") (u.set("from", per.from), u.set("to", per.to));
    if (bParam) u.set("b", bParam);
    if (debt) u.set("status", "debt");
    if (kind) u.set("kind", kind);
    if (category) u.set("category", category);
    if (q) u.set("q", q);
    if (id) u.set("id", String(id));
    if (p > 1) u.set("page", String(p));
    return `/orders?${u}`;
  };
  const linked = Object.fromEntries(await expensesBySale(rows.map((r) => r.id)));

  const keep = (o: { category?: string; q?: string; kind?: string; b?: string | null; ret?: boolean }) => {
    const u = new URLSearchParams({ p: key });
    if ("ret" in o ? o.ret : returned) u.set("ret", "1");
    if (key === "custom") (u.set("from", per.from), u.set("to", per.to));
    const bb = "b" in o ? o.b : bParam; // mặc định giữ các lô đang chọn
    if (bb) u.set("b", bb);
    if (debt) u.set("status", "debt");
    const k = "kind" in o ? o.kind : kind; // mặc định giữ loại đơn đang chọn
    if (k) u.set("kind", k);
    if (o.category) u.set("category", o.category);
    if (o.q) u.set("q", o.q);
    return `/orders?${u}`;
  };
  const exportQs = new URLSearchParams({ p: key, from: per.from, to: per.to });
  if (category) exportQs.set("category", category);
  if (q) exportQs.set("q", q);
  if (kind) exportQs.set("kind", kind);
  if (bParam) exportQs.set("b", bParam);
  if (returned) exportQs.set("ret", "1");
  const filtered = !!(q || category || debt || id || kind || picked.length || returned);
  const kindTabs = [
    [undefined, "Tất cả"],
    ["own", "Hàng của mình"],
    ["consigned", "Bán hộ"],
  ] as const;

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
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
        <div className="card col-span-2 flex items-center justify-between p-4 sm:col-span-1 sm:block lg:p-5">
          <p className="stat-label">Số đơn</p>
          <p className="tnum text-2xl font-bold sm:mt-1.5 lg:text-[28px]"><CountUp value={returned ? sum.count : sum.active} />{!returned && sum.returnedCount > 0 && <span className="ml-1.5 text-xs font-medium text-muted">(+{sum.returnedCount} hoàn)</span>}</p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">{debt ? "Giá trị đơn" : "Doanh thu"}</p>
          <p className="tnum mt-1.5 truncate text-xl font-bold sm:text-2xl lg:text-[28px]">
            <CountUp value={sum.revenue} />
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">{debt ? "Còn phải thu" : "Lợi nhuận"}</p>
          <p className={`tnum mt-1.5 truncate text-xl font-bold sm:text-2xl lg:text-[28px] ${debt ? "text-rose" : "text-jade"}`}>
            <CountUp value={debt ? sum.owed : sum.profit} />
            <span className="ml-1 align-top text-xs font-semibold text-gold sm:text-sm">₫</span>
          </p>
        </div>
      </section>

      {/* Bộ lọc */}
      <section className="card no-lift space-y-3 p-3 lg:p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex items-start gap-2.5">
            <div className="min-w-0 flex-1">
              {debt ? (
                <p className="px-1 py-2 text-sm text-muted">Đang xem mọi đơn chưa thu đủ, không giới hạn theo kỳ.</p>
              ) : (
                <PeriodFilter base="/orders" current={key} from={per.from} to={per.to} extra={{ category, q, kind, b: bParam }} />
              )}
            </div>
            <BatchFilter
              base="/orders"
              params={{ p: key, from: key === "custom" ? per.from : undefined, to: key === "custom" ? per.to : undefined, status: debt ? "debt" : undefined, kind, category, q }}
              options={allBatches.map((x) => ({ id: x.id, label: `${x.name} · ${fmtDate(x.importedAt)}` }))}
              selected={picked}
            />
          </div>
          <ListFilter
            base="/orders"
            params={{ p: key, from: key === "custom" ? per.from : undefined, to: key === "custom" ? per.to : undefined, status: debt ? "debt" : undefined, kind, b: bParam }}
            q={q ?? ""}
            category={category ?? ""}
            placeholder="Tìm sản phẩm hoặc khách hàng…"
            categoryLabel="Loại sản phẩm"
            options={[{ value: "", label: "Tất cả loại" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {kindTabs.map(([k, label]) => (
            <Link
              key={label}
              href={keep({ category, q, kind: k })}
              className={`chip rounded-full border px-3.5 py-1.5 text-sm ${
                kind === k ? "border-jade bg-jade text-white" : "border-line bg-bg text-ink hover:border-jade"
              }`}
            >
              {label}
            </Link>
          ))}
          <Link
            href={keep({ category, q, ret: !returned })}
            className={`chip rounded-full border px-3.5 py-1.5 text-sm ${
              returned ? "border-rose bg-rose text-white" : "border-line bg-bg text-ink hover:border-rose"
            }`}
          >
            Đã hoàn
          </Link>
        </div>

        {filtered && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
            <span className="text-muted">Đang lọc:</span>
            {id && (
              <Link href={keep({ category, q })} className="chip-x">
                Đơn “{rows[0]?.itemName ?? `#${id}`}” <span aria-hidden>✕</span>
              </Link>
            )}
            {debt && (
              <Link href={keep({ category, q }).replace(/&?status=debt/, "")} className="chip-x">
                Còn nợ <span aria-hidden>✕</span>
              </Link>
            )}
            {picked.length > 0 && (
              <Link href={keep({ category, q, b: null })} className="chip-x">
                {picked.length === 1 ? (allBatches.find((x) => x.id === picked[0])?.name ?? "1 lô") : `${picked.length} lô hàng`} <span aria-hidden>✕</span>
              </Link>
            )}
            {returned && (
              <Link href={keep({ category, q, ret: false })} className="chip-x">
                Đã hoàn <span aria-hidden>✕</span>
              </Link>
            )}
            {kind && (
              <Link href={keep({ category, q, kind: undefined })} className="chip-x">
                {kind === "own" ? "Hàng của mình" : "Bán hộ"} <span aria-hidden>✕</span>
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
            <Link href={keep({ kind: undefined, b: null }).replace(/&?status=debt/, "")} className="ml-auto text-jade hover:underline">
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
          <div className="mt-5">{filtered ? <Link href={keep({ kind: undefined, b: null }).replace(/&?status=debt/, "")} className="btn btn-ghost">Xoá bộ lọc</Link> : <NewSaleButton />}</div>
        </div>
      ) : (
        <>
          <OrdersList rows={rows} linked={linked} />
          <Pagination page={page} total={sum.count} href={pageHref} unit="đơn" />
          <p className="sr-only">Tổng doanh thu {vnd(sum.revenue)}</p>
        </>
      )}
    </div>
  );
}
