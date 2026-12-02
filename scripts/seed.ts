// Dữ liệu mẫu để xem thử giao diện: npm run db:seed  (cần DATABASE_URL)
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { sales } from "../src/db/schema";

const items: [string, string, number, number][] = [
  ["Vòng tay phỉ thúy băng chủng", "Vòng tay", 18_000_000, 31_500_000],
  ["Mặt dây chuyền Phật Di Lặc", "Mặt dây chuyền", 4_200_000, 7_800_000],
  ["Nhẫn yên ngựa phỉ thúy", "Nhẫn", 2_500_000, 4_900_000],
  ["Hoa tai giọt nước", "Hoa tai", 1_800_000, 3_200_000],
  ["Tỳ hưu phong thủy", "Tượng phong thủy", 6_000_000, 9_500_000],
  ["Vòng tay phỉ thúy xanh lục", "Vòng tay", 9_000_000, 15_000_000],
];
const day = (n: number) => new Date(Date.now() + 7 * 3600_000 - n * 86400_000).toISOString().slice(0, 10);

const db = drizzle(neon(process.env.DATABASE_URL!));
await db.insert(sales).values(
  items.map(([itemName, category, cost, price], i) => ({
    itemName, category, cost, price, soldAt: day(i * 3), customer: i % 2 ? "Khách lẻ" : null,
  })),
);
console.log(`Đã thêm ${items.length} đơn mẫu`);
