import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;
export function db() {
  if (!_db) {
    if (!process.env.DATABASE_URL) throw new Error("Thiếu biến môi trường DATABASE_URL");
    _db = drizzle(neon(process.env.DATABASE_URL), { schema });
  }
  return _db;
}
