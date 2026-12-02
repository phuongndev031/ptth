export type PayStatus = "paid" | "partial" | "unpaid";
export function payStatus(price: number, paid: number): PayStatus {
  if (paid >= price) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}
export const owed = (price: number, paid: number) => Math.max(0, price - paid);
