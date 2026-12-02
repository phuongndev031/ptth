import { bigint, boolean, date, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

/** Lô hàng nhập: mỗi đơn bán (1 vòng) có thể thuộc về một lô */
export const batches = pgTable("batches", {
  id: serial("id").primaryKey(),
  importedAt: date("imported_at").notNull(),
  name: text("name").notNull(),
  supplier: text("supplier"),
  /** Tổng tiền nhập cả lô (đồng) */
  totalCost: bigint("total_cost", { mode: "number" }).notNull(),
  /** Số vòng nhập về */
  quantity: integer("quantity").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm */
  deletedAt: timestamp("deleted_at"),
});

export type Batch = typeof batches.$inferSelect;

export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
  /** Đơn này bán từ lô nào (null = không thuộc lô) */
  batchId: integer("batch_id").references(() => batches.id, { onDelete: "set null" }),
  soldAt: date("sold_at").notNull(),
  itemName: text("item_name").notNull(),
  category: text("category").notNull(),
  cost: bigint("cost", { mode: "number" }).notNull().default(0),
  price: bigint("price", { mode: "number" }).notNull(),
  /** Số tiền khách đã trả. paid < price = còn nợ / đã cọc */
  paid: bigint("paid", { mode: "number" }).notNull().default(0),
  /** Hẹn thu nốt vào ngày này (chỉ khi chưa thu đủ) */
  dueAt: date("due_at"),
  customer: text("customer"),
  note: text("note"),
  /** Đơn bán hộ: `cost` là giá chủ shop lấy lại; doanh thu/lợi nhuận chỉ tính phần chênh */
  consigned: boolean("consigned").notNull().default(false),
  /** Tên chủ shop (chỉ với đơn bán hộ) */
  ownerName: text("owner_name"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm: có giá trị = đã xoá, ẩn khỏi mọi báo cáo */
  deletedAt: timestamp("deleted_at"),
});

export type Sale = typeof sales.$inferSelect;

/** Chi phí khác: ship lô hàng, ship đơn, đóng gói… Có thể gắn trực tiếp với 1 đơn bán. */
export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  spentAt: date("spent_at").notNull(),
  title: text("title").notNull(),
  kind: text("kind").notNull(),
  amount: bigint("amount", { mode: "number" }).notNull(),
  saleId: integer("sale_id").references(() => sales.id, { onDelete: "set null" }),
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  /** Xoá mềm: có giá trị = đã xoá, ẩn khỏi mọi báo cáo */
  deletedAt: timestamp("deleted_at"),
});

export type Expense = typeof expenses.$inferSelect;
export type ExpenseRow = Expense & { saleName: string | null };

/** Cài đặt dạng khoá–giá trị (VD: monthly_goal) */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
