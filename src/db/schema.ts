import { bigint, date, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const sales = pgTable("sales", {
  id: serial("id").primaryKey(),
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
