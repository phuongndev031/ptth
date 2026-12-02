const nf = new Intl.NumberFormat("vi-VN");
export const vnd = (n: number) => `${nf.format(Math.round(n))} ₫`;
export const num = (n: number) => nf.format(Math.round(n));
/** Rút gọn cho trục biểu đồ: 1,2 tr / 350 k */
export function short(n: number) {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(1).replace(".0", "").replace(".", ",")} tỷ`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1).replace(".0", "").replace(".", ",")} tr`;
  if (a >= 1e3) return `${Math.round(n / 1e3)} k`;
  return String(n);
}
export function fmtDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const DOW = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];
/** "2026-12-02" → "Thứ tư, 02/12/2026" */
export function fmtDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${DOW[new Date(y, m - 1, d).getDay()]}, ${fmtDate(iso)}`;
}

/** Tách "Thứ tư, 02/12/2026" thành thứ + ngày để hiển thị bằng hai font khác nhau */
export function dayParts(iso: string) {
  const [dow, date] = fmtDay(iso).split(", ");
  return { dow, date };
}
