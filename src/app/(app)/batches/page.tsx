import { BatchRowActions, NewBatchButton } from "@/components/batch-dialog";
import { ClickRow } from "@/components/click-row";
import { CountUp } from "@/components/count-up";
import { ProgressBar } from "@/components/progress-bar";
import { PAGE_SIZE, Pagination, pageOf } from "@/components/pagination";
import { fmtDate, num, short, vnd } from "@/lib/format";
import { listBatches } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function Batches({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const all = await listBatches();
  const page = Math.min(pageOf(sp.page), Math.max(1, Math.ceil(all.length / PAGE_SIZE)));
  const rows = all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalCost = all.reduce((s, b) => s + b.totalCost + b.shipCost, 0);
  const qty = all.reduce((s, b) => s + b.quantity, 0);
  const left = all.reduce((s, b) => s + b.remaining, 0);
  // vốn đang tồn = giá vốn trung bình × số vòng còn lại của từng lô
  const stockValue = all.reduce((s, b) => s + b.remainingCost, 0);

  return (
    <div className="page-in space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Kho hàng</p>
          <h1 className="font-script text-4xl font-bold leading-tight md:text-5xl">Nhập hàng</h1>
          <p className="mt-1 text-sm text-muted">Quản lý các lô vòng nhập về và số đã bán</p>
        </div>
        <NewBatchButton />
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Số lô</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]"><CountUp value={all.length} /></p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Tổng vốn nhập</p>
          <p className="tnum mt-1.5 whitespace-nowrap text-xl font-bold lg:text-lg xl:text-2xl">
            <CountUp value={totalCost} fmt="vnd" />
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Vòng còn tồn</p>
          <p className="tnum mt-1.5 text-2xl font-bold lg:text-[28px]">
            <CountUp value={left} />
            <span className="ml-1 text-sm font-medium text-muted">/ {num(qty)}</span>
          </p>
        </div>
        <div className="card p-4 lg:p-5">
          <p className="stat-label">Vốn đang tồn</p>
          <p className="tnum mt-1.5 whitespace-nowrap text-xl font-bold text-jade lg:text-lg xl:text-2xl">
            <CountUp value={stockValue} fmt="vnd" />
          </p>
        </div>
      </section>

      {rows.length === 0 ? (
        <div className="card no-lift flex flex-col items-center px-6 py-16 text-center">
          <h2 className="font-serif text-2xl font-semibold">Chưa có lô hàng nào</h2>
          <p className="mt-1 max-w-sm text-sm text-muted">Nhập lô đầu tiên để theo dõi số vòng đã bán và còn lại.</p>
          <div className="mt-5">
            <NewBatchButton />
          </div>
        </div>
      ) : (
        <ul className="card no-lift divide-y divide-line/70 overflow-hidden">
          {rows.map((b) => {
            const pct = Math.min(100, Math.round((b.sold / b.quantity) * 100));
            const out = b.remaining <= 0;
            const low = !out && b.remaining <= Math.max(1, Math.floor(b.quantity * 0.2));
            return (
              <ClickRow key={b.id} className="order-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 lg:px-5">
                <div className="col-span-2 min-w-0 md:col-span-1">
                  <p className="truncate font-medium leading-snug">
                    {b.name} <span className="font-normal text-muted">· {fmtDate(b.importedAt)}</span>
                  </p>
                  {(b.supplier || b.note) && (
                    <p className="truncate text-xs text-muted">{[b.supplier, b.note].filter(Boolean).join(" · ")}</p>
                  )}
                  {/* thanh tiến độ + trạng thái luôn nằm trên 1 dòng */}
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <ProgressBar pct={pct} label={`Đã bán ${b.sold}/${b.quantity}`} />
                    </div>
                    <p className={`tnum shrink-0 whitespace-nowrap text-xs font-medium ${out ? "text-rose" : low ? "text-gold" : "text-muted"}`}>
                      {out ? "Hết hàng" : low ? `Sắp hết · còn ${b.remaining}` : `Còn ${b.remaining}`} · bán {b.sold}/{b.quantity}
                    </p>
                  </div>
                </div>

                {/* Điện thoại: mỗi số liệu một dòng (nhãn trái, số phải), không xuống dòng */}
                <dl className="col-span-2 space-y-1 border-t border-line/60 pt-2.5 text-xs md:hidden">
                  <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                    <dt className="text-muted">Tổng vốn</dt>
                    <dd className="tnum text-sm font-semibold">{vnd(b.totalCost + b.shipCost)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                    <dt className="text-muted">Nhập + ship</dt>
                    <dd className="tnum">
                      {vnd(b.totalCost)} + <span className="font-medium text-rose">{b.shipCost > 0 ? vnd(b.shipCost) : "chưa có ship"}</span>
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                    <dt className="text-muted">TB mỗi vòng</dt>
                    <dd className="tnum">{vnd(b.unitCost)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3 whitespace-nowrap">
                    <dt className="text-muted">{b.recouped >= 0 ? "Đã hoàn vốn, lãi" : "Thu về"}</dt>
                    <dd className="tnum font-medium text-jade">{b.recouped >= 0 ? vnd(b.recouped) : vnd(b.revenue)}</dd>
                  </div>
                </dl>

                <div className="hidden text-right md:block">
                  <p className="tnum font-semibold">{vnd(b.totalCost + b.shipCost)}</p>
                  <p className="tnum text-xs text-muted">
                    {b.shipCost > 0 ? (
                      <>
                        {vnd(b.totalCost)} nhập + <span className="font-medium text-rose">{vnd(b.shipCost)} ship</span>
                      </>
                    ) : (
                      "chưa có chi phí ship"
                    )}
                  </p>
                  <p className="tnum text-xs text-muted">TB {vnd(b.unitCost)}/vòng</p>
                  <p className="tnum text-xs text-jade">
                    {b.recouped >= 0 ? `Đã hoàn vốn, lãi ${vnd(b.recouped)}` : `Thu về ${vnd(b.revenue)}`}
                  </p>
                </div>
                <div className="col-span-2 flex justify-start xl:justify-end">
                  <BatchRowActions batch={b} />
                </div>
              </ClickRow>
            );
          })}
        </ul>
      )}
      <Pagination page={page} total={all.length} href={(p) => (p > 1 ? `/batches?page=${p}` : "/batches")} unit="lô" />
    </div>
  );
}
