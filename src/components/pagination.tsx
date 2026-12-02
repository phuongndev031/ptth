import Link from "next/link";

export const PAGE_SIZE = 20;

/** Đọc ?page=… an toàn, trả về số trang hợp lệ (≥ 1) */
export const pageOf = (v?: string) => Math.max(1, Math.floor(Number(v)) || 1);

function pageWindow(cur: number, last: number): (number | "…")[] {
  const set = new Set([1, last, cur - 1, cur, cur + 1]);
  if (cur <= 3) [2, 3, 4].forEach((n) => set.add(n));
  if (cur >= last - 2) [last - 1, last - 2, last - 3].forEach((n) => set.add(n));
  const nums = [...set].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const out: (number | "…")[] = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) out.push("…");
    out.push(n);
  });
  return out;
}

const base = "pager-btn tnum grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm font-medium transition";

/**
 * Phân trang theo số trang. `href(p)` trả về đường dẫn của trang p (giữ nguyên các bộ lọc đang chọn).
 */
export function Pagination({ page, total, href, unit = "mục" }: { page: number; total: number; href: (p: number) => string; unit?: string }) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (last <= 1) return null;
  const cur = Math.min(page, last);
  const from = (cur - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, cur * PAGE_SIZE);

  const arrow = (p: number, disabled: boolean, label: string, d: string) =>
    disabled ? (
      <span className={`${base} cursor-not-allowed border-line bg-surface text-muted opacity-40`} aria-disabled aria-label={label}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
      </span>
    ) : (
      <Link href={href(p)} aria-label={label} className={`${base} border-line bg-surface text-ink hover:border-jade hover:text-jade`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
      </Link>
    );

  return (
    <nav aria-label="Phân trang" className="flex flex-col items-center gap-3 pt-1 sm:flex-row sm:justify-between">
      <p className="tnum text-sm text-muted">
        Hiện <b className="text-ink">{from}–{to}</b> trong tổng {total} {unit}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {arrow(cur - 1, cur <= 1, "Trang trước", "M15 6l-6 6 6 6")}
        {pageWindow(cur, last).map((n, i) =>
          n === "…" ? (
            <span key={`g${i}`} className="px-1 text-muted" aria-hidden>…</span>
          ) : n === cur ? (
            <span key={n} aria-current="page" className={`${base} border-jade bg-jade text-white shadow-sm`}>{n}</span>
          ) : (
            <Link key={n} href={href(n)} className={`${base} border-line bg-surface text-ink hover:border-jade hover:text-jade`}>{n}</Link>
          ),
        )}
        {arrow(cur + 1, cur >= last, "Trang sau", "M9 6l6 6-6 6")}
      </div>
    </nav>
  );
}
