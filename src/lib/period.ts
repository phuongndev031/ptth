export type PeriodKey = "today" | "week" | "month" | "year" | "custom";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "week", label: "Tuần này" },
  { key: "month", label: "Tháng này" },
  { key: "year", label: "Năm nay" },
  { key: "custom", label: "Tuỳ chọn" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
/** Ngày hiện tại theo giờ Việt Nam (UTC+7) */
export function todayVN() {
  return iso(new Date(Date.now() + 7 * 3600_000));
}
const parse = (s: string) => new Date(`${s}T00:00:00Z`);
/** Ngày ISO có thật trên lịch (loại 2026-02-31, 0000-00-00… vốn làm Postgres báo lỗi 500) */
const valid = (s?: string) => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && iso(d) === s && s >= "2000-01-01" && s <= "2100-12-31";
};

export function resolvePeriod(sp: { p?: string; from?: string; to?: string }) {
  const key = (PERIODS.find((x) => x.key === sp.p)?.key ?? "month") as PeriodKey;
  const today = todayVN();
  const t = parse(today);
  let from = today;
  let to = today;
  // Tuần / tháng / năm lấy trọn kỳ (từ ngày đầu đến ngày cuối kỳ), không dừng ở hôm nay
  if (key === "week") {
    const dow = (t.getUTCDay() + 6) % 7; // Thứ 2 = 0
    from = iso(new Date(t.getTime() - dow * 86400_000));
    to = iso(new Date(t.getTime() + (6 - dow) * 86400_000)); // Chủ nhật
  } else if (key === "month") {
    from = today.slice(0, 8) + "01";
    to = iso(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0))); // ngày cuối tháng
  } else if (key === "year") {
    from = today.slice(0, 4) + "-01-01";
    to = today.slice(0, 4) + "-12-31";
  } else if (key === "custom") {
    from = valid(sp.from) ? sp.from! : today.slice(0, 8) + "01";
    to = valid(sp.to) ? sp.to! : today;
    if (from > to) [from, to] = [to, from];
  }
  const days = Math.round((parse(to).getTime() - parse(from).getTime()) / 86400_000) + 1;
  return { key, from, to, days };
}
